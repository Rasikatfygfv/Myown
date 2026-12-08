package com.scamportal;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.scamportal.dto.JobAnalysisDtos.JobAnalysisRequest;
import com.scamportal.engine.ScamDetectionEngine;
import com.scamportal.entity.DetectionRule;
import com.scamportal.repository.CompanyRepository;
import com.scamportal.repository.DetectionRuleRepository;
import com.scamportal.repository.RecruiterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class ScamDetectionEngineTest {
    private ScamDetectionEngine engine;

    @BeforeEach
    void setUp() {
        DetectionRuleRepository ruleRepo = Mockito.mock(DetectionRuleRepository.class);
        CompanyRepository companyRepo = Mockito.mock(CompanyRepository.class);
        RecruiterRepository recruiterRepo = Mockito.mock(RecruiterRepository.class);

        DetectionRule feeRule = new DetectionRule();
        feeRule.setRuleCode("RULE_UPFRONT_FEE");
        feeRule.setTitle("Upfront Fee Requested");
        feeRule.setCategory("Financial Exploitation");
        feeRule.setDescription("Registration fee detected.");
        feeRule.setKeywordsJson("[\"registration fee\",\"security deposit\"]");
        feeRule.setWeight(28);
        feeRule.setSeverity("CRITICAL");
        feeRule.setIsActive(true);

        DetectionRule otpRule = new DetectionRule();
        otpRule.setRuleCode("RULE_SENSITIVE_DATA");
        otpRule.setTitle("OTP or PIN Request");
        otpRule.setCategory("Credential Theft");
        otpRule.setDescription("Sensitive credentials requested.");
        otpRule.setKeywordsJson("[\"otp\",\"bank pin\"]");
        otpRule.setWeight(30);
        otpRule.setSeverity("CRITICAL");
        otpRule.setIsActive(true);

        DetectionRule noInterviewRule = new DetectionRule();
        noInterviewRule.setRuleCode("RULE_NO_INTERVIEW");
        noInterviewRule.setTitle("No Interview Selection");
        noInterviewRule.setCategory("Process Bypass");
        noInterviewRule.setDescription("Direct joining without interview.");
        noInterviewRule.setKeywordsJson("[\"no interview\",\"direct joining\"]");
        noInterviewRule.setWeight(18);
        noInterviewRule.setSeverity("HIGH");
        noInterviewRule.setIsActive(true);

        Mockito.when(ruleRepo.findByIsActiveTrueOrderByIdAsc()).thenReturn(List.of(feeRule, otpRule, noInterviewRule));
        Mockito.when(companyRepo.findByNameIgnoreCase(Mockito.anyString())).thenReturn(Optional.empty());
        Mockito.when(recruiterRepo.findByEmailIgnoreCase(Mockito.anyString())).thenReturn(Optional.empty());

        engine = new ScamDetectionEngine(ruleRepo, companyRepo, recruiterRepo, new ObjectMapper());
    }

    @Test
    void highRiskScamPostingScoresHighAndExplainsIndicators() {
        JobAnalysisRequest req = new JobAnalysisRequest(
            "Remote Data Entry", "QuickHire Hub", "Alex", "hr@gmail.com", "",
            "Urgent direct joining with no interview! Pay registration fee of 2000 and share bank OTP.",
            "5000 daily", "http://bit.ly/fake", "Remote", "WhatsApp", 2000.0, ""
        );
        var outcome = engine.evaluate(req);
        assertEquals("HIGH_RISK", outcome.riskClassification());
        assertTrue(outcome.riskScore() >= 60);
        assertEquals(3, outcome.indicators().size());
        assertTrue(outcome.missingInfo().stream().anyMatch(m -> m.contains("contact number")));
    }

    @Test
    void legitimatePostingScoresLowRisk() {
        JobAnalysisRequest req = new JobAnalysisRequest(
            "Software Engineer", "Infosys Limited", "Ananya", "careers@infosys.com", "+91-80-28520261",
            "Design and develop Java Spring Boot APIs and MySQL schemas. Two technical interview rounds.",
            "INR 6,50,000 PA", "https://www.infosys.com/careers", "Bengaluru", "Official Portal", 0.0, ""
        );
        var outcome = engine.evaluate(req);
        assertEquals("LOW_RISK", outcome.riskClassification());
        assertEquals(0, outcome.riskScore());
        assertTrue(outcome.indicators().isEmpty());
    }
}
