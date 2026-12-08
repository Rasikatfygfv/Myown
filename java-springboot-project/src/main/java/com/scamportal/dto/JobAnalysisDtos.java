package com.scamportal.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public class JobAnalysisDtos {
    public record JobAnalysisRequest(
        @NotBlank @Size(min = 2, max = 200) String jobTitle,
        @NotBlank @Size(min = 2, max = 200) String companyName,
        String recruiterName,
        String recruiterEmail,
        String contactNumber,
        @NotBlank @Size(min = 20, max = 10000) String jobDescription,
        String salaryOffered,
        String applicationUrl,
        String jobLocation,
        String communicationChannel,
        @Min(0) Double registrationFee,
        String additionalDetails
    ) {}

    public record IndicatorDto(
        String ruleCode,
        String indicatorTitle,
        String category,
        String severity,
        int scoreContribution,
        String explanation,
        String matchedEvidence
    ) {}

    public record JobAnalysisResponse(
        Long resultId,
        Long submissionId,
        Long historyId,
        int riskScore,
        String riskClassification,
        String classificationLabel,
        String summary,
        List<IndicatorDto> indicators,
        List<String> missingInfo,
        List<String> recommendations
    ) {}
}
