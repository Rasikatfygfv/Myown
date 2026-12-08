package com.scamportal.controller;

import com.scamportal.dto.ReportAndAdminDtos.*;
import com.scamportal.entity.*;
import com.scamportal.exception.ResourceNotFoundException;
import com.scamportal.repository.*;
import com.scamportal.service.UserReportService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AdminAndUserActivityController {
    private final UserRepository userRepository;
    private final DetectionResultRepository resultRepository;
    private final UserReportRepository reportRepository;
    private final DetectionIndicatorRepository indicatorRepository;
    private final DetectionRuleRepository ruleRepository;
    private final CompanyRepository companyRepository;
    private final NotificationRepository notificationRepository;
    private final FeedbackRepository feedbackRepository;
    private final UserReportService userReportService;

    public AdminAndUserActivityController(
        UserRepository userRepository,
        DetectionResultRepository resultRepository,
        UserReportRepository reportRepository,
        DetectionIndicatorRepository indicatorRepository,
        DetectionRuleRepository ruleRepository,
        CompanyRepository companyRepository,
        NotificationRepository notificationRepository,
        FeedbackRepository feedbackRepository,
        UserReportService userReportService
    ) {
        this.userRepository = userRepository;
        this.resultRepository = resultRepository;
        this.reportRepository = reportRepository;
        this.indicatorRepository = indicatorRepository;
        this.ruleRepository = ruleRepository;
        this.companyRepository = companyRepository;
        this.notificationRepository = notificationRepository;
        this.feedbackRepository = feedbackRepository;
        this.userReportService = userReportService;
    }

    @GetMapping("/notifications")
    public List<Notification> myNotifications(Authentication auth) {
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return notificationRepository.findUserAndGlobalNotifications(user.getId());
    }

    @PostMapping("/feedback")
    public Feedback submitFeedback(Authentication auth, @Valid @RequestBody FeedbackRequest req) {
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Feedback f = new Feedback();
        f.setUser(user);
        f.setRating(req.rating());
        f.setCategory(req.category());
        f.setMessage(req.message());
        return feedbackRepository.save(f);
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @GetMapping("/admin/analytics")
    public Map<String, Object> adminAnalytics() {
        return Map.of(
            "totalUsers", userRepository.count(),
            "totalAnalyses", resultRepository.count(),
            "lowRiskCount", resultRepository.countByRiskClassification("LOW_RISK"),
            "mediumRiskCount", resultRepository.countByRiskClassification("MEDIUM_RISK"),
            "highRiskCount", resultRepository.countByRiskClassification("HIGH_RISK"),
            "totalReports", reportRepository.count(),
            "pendingReports", reportRepository.countByStatus("PENDING"),
            "topIndicators", indicatorRepository.findTopIndicatorCounts()
        );
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @GetMapping("/admin/users")
    public List<User> listUsers() {
        return userRepository.findAll();
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @PatchMapping("/admin/users/{id}/status")
    public User toggleUserStatus(@PathVariable Long id, @RequestBody Map<String, Boolean> body) {
        User u = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        u.setIsActive(Boolean.TRUE.equals(body.get("isActive")));
        return userRepository.save(u);
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @GetMapping("/admin/reports")
    public List<UserReport> listAllReports() {
        return reportRepository.findAllByOrderByCreatedAtDesc();
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @PatchMapping("/admin/reports/{id}")
    public UserReport updateReport(@PathVariable Long id, @Valid @RequestBody ReportStatusUpdateRequest req) {
        return userReportService.updateStatus(id, req.status(), req.adminNotes());
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @GetMapping("/admin/rules")
    public List<DetectionRule> listRules() {
        return ruleRepository.findAll();
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @PutMapping("/admin/rules/{id}")
    public DetectionRule updateRule(@PathVariable Long id, @Valid @RequestBody RuleRequest req) {
        DetectionRule rule = ruleRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Rule not found"));
        rule.setTitle(req.title());
        rule.setCategory(req.category());
        rule.setDescription(req.description());
        rule.setKeywordsJson(req.keywords() == null ? "[]" : req.keywords());
        rule.setWeight(req.weight());
        rule.setSeverity(req.severity());
        rule.setIsActive(req.isActive());
        rule.setUpdatedAt(Instant.now());
        return ruleRepository.save(rule);
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @PostMapping("/admin/companies")
    public Company saveCompany(@Valid @RequestBody CompanyRequest req) {
        Company c = new Company();
        c.setName(req.name());
        c.setDomain(req.domain());
        c.setWebsite(req.website());
        c.setIndustry(req.industry());
        c.setVerificationStatus(req.verificationStatus());
        c.setNotes(req.notes());
        return companyRepository.save(c);
    }
}
