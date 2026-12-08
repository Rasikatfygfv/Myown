package com.scamportal.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public class ReportAndAdminDtos {
    public record ReportStatusUpdateRequest(
        @NotBlank String status,
        String adminNotes
    ) {}

    public record CompanyRequest(
        @NotBlank String name,
        String domain,
        String website,
        String industry,
        @NotBlank String verificationStatus,
        String notes
    ) {}

    public record RuleRequest(
        @NotBlank String ruleCode,
        @NotBlank String title,
        @NotBlank String category,
        @NotBlank String description,
        String keywords,
        @Min(1) @Max(50) int weight,
        @NotBlank String severity,
        boolean isActive
    ) {}

    public record FeedbackRequest(
        @Min(1) @Max(5) int rating,
        @NotBlank String category,
        @NotBlank String message
    ) {}
}
