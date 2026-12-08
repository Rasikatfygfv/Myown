package com.scamportal.service;

import com.scamportal.entity.Company;
import com.scamportal.entity.Notification;
import com.scamportal.entity.User;
import com.scamportal.entity.UserReport;
import com.scamportal.exception.DuplicateSubmissionException;
import com.scamportal.exception.ResourceNotFoundException;
import com.scamportal.repository.CompanyRepository;
import com.scamportal.repository.NotificationRepository;
import com.scamportal.repository.UserReportRepository;
import com.scamportal.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;

@Service
public class UserReportService {
    private final UserReportRepository reportRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final NotificationRepository notificationRepository;
    private final FileStorageService fileStorageService;

    public UserReportService(
        UserReportRepository reportRepository,
        UserRepository userRepository,
        CompanyRepository companyRepository,
        NotificationRepository notificationRepository,
        FileStorageService fileStorageService
    ) {
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.notificationRepository = notificationRepository;
        this.fileStorageService = fileStorageService;
    }

    @Transactional
    public UserReport submitReport(
        String userEmail, String jobTitle, String companyName, String recruiterName,
        String recruiterEmail, String applicationUrl, String description, MultipartFile evidence
    ) throws Exception {
        User user = userRepository.findByEmailIgnoreCase(userEmail)
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String rawKey = user.getId() + "|" + companyName.trim().toLowerCase() + "|" + jobTitle.trim().toLowerCase();
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(rawKey.getBytes(StandardCharsets.UTF_8));
        String dupHash = HexFormat.of().formatHex(digest);

        if (reportRepository.existsByDuplicateHashAndCreatedAtAfter(dupHash, Instant.now().minus(24, ChronoUnit.HOURS))) {
            throw new DuplicateSubmissionException("Duplicate report submitted within the last 24 hours.");
        }

        FileStorageService.StoredFile stored = fileStorageService.storeEvidence(evidence);

        UserReport report = new UserReport();
        report.setUser(user);
        report.setJobTitle(jobTitle.trim());
        report.setCompanyName(companyName.trim());
        report.setRecruiterName(recruiterName);
        report.setRecruiterEmail(recruiterEmail);
        report.setApplicationUrl(applicationUrl);
        report.setDescription(description.trim());
        report.setDuplicateHash(dupHash);
        if (stored != null) {
            report.setEvidenceFilename(stored.filename());
            report.setEvidenceOriginalName(stored.originalName());
            report.setEvidenceMime(stored.mimeType());
        }
        report = reportRepository.save(report);

        Company company = companyRepository.findByNameIgnoreCase(companyName.trim()).orElseGet(() -> {
            Company c = new Company();
            c.setName(companyName.trim());
            c.setVerificationStatus("UNVERIFIED");
            c.setReportedCount(0);
            return c;
        });
        company.setReportedCount(company.getReportedCount() + 1);
        if ("UNVERIFIED".equals(company.getVerificationStatus()) && company.getReportedCount() >= 2) {
            company.setVerificationStatus("UNDER_REVIEW");
        }
        companyRepository.save(company);

        return report;
    }

    @Transactional
    public UserReport updateStatus(Long reportId, String status, String adminNotes) {
        UserReport report = reportRepository.findById(reportId)
            .orElseThrow(() -> new ResourceNotFoundException("Report not found"));
        report.setStatus(status);
        report.setAdminNotes(adminNotes);
        report.setUpdatedAt(Instant.now());
        report = reportRepository.save(report);

        if ("VERIFIED_SCAM".equals(status)) {
            companyRepository.findByNameIgnoreCase(report.getCompanyName()).ifPresent(c -> {
                c.setVerificationStatus("FLAGGED");
                companyRepository.save(c);
            });
        }

        Notification n = new Notification();
        n.setUser(report.getUser());
        n.setTitle("Report #" + report.getId() + " Status Updated: " + status);
        n.setMessage("Your report on " + report.getCompanyName() + " is now " + status + ".");
        n.setType("REPORT_UPDATE");
        notificationRepository.save(n);

        return report;
    }
}
