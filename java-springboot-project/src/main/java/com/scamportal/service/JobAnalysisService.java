package com.scamportal.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.scamportal.dto.JobAnalysisDtos.*;
import com.scamportal.engine.ScamDetectionEngine;
import com.scamportal.engine.ScamDetectionEngine.EvaluationOutcome;
import com.scamportal.entity.*;
import com.scamportal.exception.ResourceNotFoundException;
import com.scamportal.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class JobAnalysisService {
    private final ScamDetectionEngine detectionEngine;
    private final JobSubmissionRepository submissionRepository;
    private final DetectionResultRepository resultRepository;
    private final DetectionIndicatorRepository indicatorRepository;
    private final AnalysisHistoryRepository historyRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public JobAnalysisService(
        ScamDetectionEngine detectionEngine,
        JobSubmissionRepository submissionRepository,
        DetectionResultRepository resultRepository,
        DetectionIndicatorRepository indicatorRepository,
        AnalysisHistoryRepository historyRepository,
        UserRepository userRepository,
        ObjectMapper objectMapper
    ) {
        this.detectionEngine = detectionEngine;
        this.submissionRepository = submissionRepository;
        this.resultRepository = resultRepository;
        this.indicatorRepository = indicatorRepository;
        this.historyRepository = historyRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public JobAnalysisResponse analyzeAndSave(String userEmail, JobAnalysisRequest req) throws Exception {
        User user = userRepository.findByEmailIgnoreCase(userEmail)
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        EvaluationOutcome outcome = detectionEngine.evaluate(req);

        JobSubmission submission = new JobSubmission();
        submission.setUser(user);
        submission.setJobTitle(req.jobTitle().trim());
        submission.setCompanyName(req.companyName().trim());
        submission.setRecruiterName(req.recruiterName());
        submission.setRecruiterEmail(req.recruiterEmail());
        submission.setContactNumber(req.contactNumber());
        submission.setJobDescription(req.jobDescription());
        submission.setSalaryOffered(req.salaryOffered());
        submission.setApplicationUrl(req.applicationUrl());
        submission.setJobLocation(req.jobLocation());
        submission.setCommunicationChannel(req.communicationChannel());
        submission.setRegistrationFee(req.registrationFee() == null ? 0.0 : req.registrationFee());
        submission.setAdditionalDetails(req.additionalDetails());
        submission = submissionRepository.save(submission);

        DetectionResult result = new DetectionResult();
        result.setSubmission(submission);
        result.setRiskScore(outcome.riskScore());
        result.setRiskClassification(outcome.riskClassification());
        result.setSummary(outcome.summary());
        result.setMissingInfoJson(objectMapper.writeValueAsString(outcome.missingInfo()));
        result.setRecommendationsJson(objectMapper.writeValueAsString(outcome.recommendations()));
        result = resultRepository.save(result);

        for (IndicatorDto dto : outcome.indicators()) {
            DetectionIndicator ind = new DetectionIndicator();
            ind.setResult(result);
            ind.setRuleCode(dto.ruleCode());
            ind.setIndicatorTitle(dto.indicatorTitle());
            ind.setCategory(dto.category());
            ind.setSeverity(dto.severity());
            ind.setScoreContribution(dto.scoreContribution());
            ind.setExplanation(dto.explanation());
            ind.setMatchedEvidence(dto.matchedEvidence());
            indicatorRepository.save(ind);
        }

        AnalysisHistory history = new AnalysisHistory();
        history.setUser(user);
        history.setSubmission(submission);
        history.setResult(result);
        history = historyRepository.save(history);

        return new JobAnalysisResponse(
            result.getId(), submission.getId(), history.getId(),
            outcome.riskScore(), outcome.riskClassification(), outcome.classificationLabel(),
            outcome.summary(), outcome.indicators(), outcome.missingInfo(), outcome.recommendations()
        );
    }

    public List<AnalysisHistory> getUserHistory(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail)
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return historyRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
    }
}
