package com.scamportal.controller;

import com.scamportal.entity.User;
import com.scamportal.entity.UserReport;
import com.scamportal.exception.ResourceNotFoundException;
import com.scamportal.repository.UserReportRepository;
import com.scamportal.repository.UserRepository;
import com.scamportal.service.FileStorageService;
import com.scamportal.service.UserReportService;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final UserReportService reportService;
    private final UserReportRepository reportRepository;
    private final UserRepository userRepository;
    private final FileStorageService fileStorageService;

    public ReportController(
        UserReportService reportService,
        UserReportRepository reportRepository,
        UserRepository userRepository,
        FileStorageService fileStorageService
    ) {
        this.reportService = reportService;
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.fileStorageService = fileStorageService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> submit(
        Authentication auth,
        @RequestParam String jobTitle,
        @RequestParam String companyName,
        @RequestParam(required = false) String recruiterName,
        @RequestParam(required = false) String recruiterEmail,
        @RequestParam(required = false) String applicationUrl,
        @RequestParam String description,
        @RequestParam(required = false) MultipartFile evidence
    ) throws Exception {
        UserReport saved = reportService.submitReport(
            auth.getName(), jobTitle, companyName, recruiterName, recruiterEmail, applicationUrl, description, evidence
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("id", saved.getId(), "status", saved.getStatus()));
    }

    @GetMapping("/my")
    public List<UserReport> myReports(Authentication auth) {
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return reportRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
    }

    @GetMapping("/{id}/evidence")
    public ResponseEntity<Resource> downloadEvidence(Authentication auth, @PathVariable Long id) throws Exception {
        UserReport report = reportRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Report not found"));
        boolean isOwner = report.getUser().getEmail().equalsIgnoreCase(auth.getName());
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!isOwner && !isAdmin) throw new AccessDeniedException("Denied");

        Resource res = fileStorageService.loadEvidence(report.getEvidenceFilename());
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(report.getEvidenceMime()))
            .body(res);
    }
}
