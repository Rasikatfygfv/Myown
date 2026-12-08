package com.scamportal.engine;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.scamportal.dto.JobAnalysisDtos.IndicatorDto;
import com.scamportal.dto.JobAnalysisDtos.JobAnalysisRequest;
import com.scamportal.entity.Company;
import com.scamportal.entity.DetectionRule;
import com.scamportal.entity.Recruiter;
import com.scamportal.repository.CompanyRepository;
import com.scamportal.repository.DetectionRuleRepository;
import com.scamportal.repository.RecruiterRepository;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class ScamDetectionEngine {
    private static final Set<String> FREE_WEBMAIL = Set.of(
        "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "rediffmail.com", "ymail.com", "protonmail.com", "proton.me"
    );
    private static final Pattern DAILY_SALARY_PATTERN = Pattern.compile("(?:rs\\.?|inr|\\$|usd)?\\s*(\\d[\\d,]{3,})\\s*(?:/|\\s*per\\s*)\\s*(?:day|daily|hr|hour)", Pattern.CASE_INSENSITIVE);
    private static final Pattern MONTHLY_SALARY_PATTERN = Pattern.compile("(?:rs\\.?|inr|\\$|usd)?\\s*(\\d[\\d,]{4,})\\s*(?:/|\\s*per\\s*)?\\s*(?:month|pm|monthly)", Pattern.CASE_INSENSITIVE);

    private final DetectionRuleRepository ruleRepository;
    private final CompanyRepository companyRepository;
    private final RecruiterRepository recruiterRepository;
    private final ObjectMapper objectMapper;

    public ScamDetectionEngine(
        DetectionRuleRepository ruleRepository,
        CompanyRepository companyRepository,
        RecruiterRepository recruiterRepository,
        ObjectMapper objectMapper
    ) {
        this.ruleRepository = ruleRepository;
        this.companyRepository = companyRepository;
        this.recruiterRepository = recruiterRepository;
        this.objectMapper = objectMapper;
    }

    public record EvaluationOutcome(
        int riskScore,
        String riskClassification,
        String classificationLabel,
        String summary,
        List<IndicatorDto> indicators,
        List<String> missingInfo,
        List<String> recommendations
    ) {}

    public EvaluationOutcome evaluate(JobAnalysisRequest request) {
        List<DetectionRule> rules = ruleRepository.findByIsActiveTrueOrderByIdAsc();
        List<IndicatorDto> indicators = new ArrayList<>();
        List<String> missingInfo = new ArrayList<>();

        String email = safe(request.recruiterEmail());
        String url = safe(request.applicationUrl());
        String phone = safe(request.contactNumber());
        String salary = safe(request.salaryOffered());
        String location = safe(request.jobLocation());
        String channel = safe(request.communicationChannel());
        double fee = request.registrationFee() == null ? 0.0 : request.registrationFee();

        if (email.isBlank()) missingInfo.add("Recruiter email address was not provided.");
        if (url.isBlank()) missingInfo.add("Application URL was not provided.");
        if (phone.isBlank()) missingInfo.add("Recruiter contact number was not provided.");
        if (salary.isBlank()) missingInfo.add("Salary figure was not specified.");
        if (location.isBlank()) missingInfo.add("Job location was not specified.");

        String fullText = String.join(" ",
            safe(request.jobTitle()), safe(request.companyName()), safe(request.jobDescription()),
            salary, url, channel, safe(request.additionalDetails())
        );

        String emailDomain = extractEmailDomain(email);
        String urlHost = extractHost(url);

        for (DetectionRule rule : rules) {
            List<String> keywords = parseKeywords(rule.getKeywordsJson());
            boolean triggered = false;
            String evidence = "";
            String explanation = rule.getDescription();

            switch (rule.getRuleCode()) {
                case "RULE_UPFRONT_FEE" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    if (fee > 0 || !hits.isEmpty()) {
                        triggered = true;
                        evidence = (fee > 0 ? "Declared fee: " + fee + " " : "") + (hits.isEmpty() ? "" : "Terms: " + String.join(", ", hits));
                    }
                }
                case "RULE_SENSITIVE_DATA" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    if (!hits.isEmpty()) {
                        triggered = true;
                        evidence = "Sensitive credential terms: " + String.join(", ", hits);
                    }
                }
                case "RULE_UNREALISTIC_SALARY" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    String anomaly = detectSalaryAnomaly(salary, safe(request.jobDescription()));
                    if (!hits.isEmpty() || anomaly != null) {
                        triggered = true;
                        evidence = anomaly != null ? anomaly : "Matched claims: " + String.join(", ", hits);
                    }
                }
                case "RULE_NO_INTERVIEW" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    if (!hits.isEmpty()) {
                        triggered = true;
                        evidence = "Process bypass terms: " + String.join(", ", hits);
                    }
                }
                case "RULE_FREE_EMAIL" -> {
                    if (!emailDomain.isBlank() && (FREE_WEBMAIL.contains(emailDomain) || keywords.contains(emailDomain))) {
                        triggered = true;
                        evidence = "Free webmail domain used: @" + emailDomain;
                    }
                }
                case "RULE_SUSPICIOUS_DOMAIN" -> {
                    String target = (emailDomain + " " + urlHost).trim();
                    List<String> hits = target.isBlank() ? List.of() : findMatches(target, keywords);
                    Optional<Company> verified = companyRepository.findByNameIgnoreCase(request.companyName().trim())
                        .filter(c -> "VERIFIED".equalsIgnoreCase(c.getVerificationStatus()));
                    String mismatch = "";
                    if (verified.isPresent() && verified.get().getDomain() != null && !emailDomain.isBlank()
                        && !emailDomain.endsWith(verified.get().getDomain()) && !FREE_WEBMAIL.contains(emailDomain)) {
                        mismatch = "Domain @" + emailDomain + " mismatches verified @" + verified.get().getDomain();
                    }
                    if (!hits.isEmpty() || !mismatch.isBlank()) {
                        triggered = true;
                        evidence = !mismatch.isBlank() ? mismatch : "Suspicious domain indicators: " + String.join(", ", hits);
                    }
                }
                case "RULE_SUSPICIOUS_LINK" -> {
                    List<String> hits = findMatches(url + " " + safe(request.jobDescription()), keywords);
                    boolean rawIp = url.toLowerCase().matches("^https?://\\d{1,3}(\\.\\d{1,3}){3}.*");
                    if (!hits.isEmpty() || rawIp) {
                        triggered = true;
                        evidence = rawIp ? "Raw IP URL detected" : "Link indicators: " + String.join(", ", hits);
                    }
                }
                case "RULE_URGENT_PRESSURE" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    if (!hits.isEmpty()) {
                        triggered = true;
                        evidence = "Urgency indicators: " + String.join(", ", hits);
                    }
                }
                case "RULE_WFH_ADVANCE" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    boolean wfh = hits.stream().anyMatch(h -> h.contains("work from home") || h.contains("data entry") || h.contains("typing"));
                    boolean advance = fee > 0 || hits.stream().anyMatch(h -> h.contains("deposit") || h.contains("charge") || h.contains("payment"));
                    if (wfh && advance) {
                        triggered = true;
                        evidence = "Remote role combined with advance payment terms";
                    }
                }
                case "RULE_POOR_STRUCTURE" -> {
                    List<String> hits = findMatches(fullText, keywords);
                    long exclamations = safe(request.jobDescription()).chars().filter(ch -> ch == '!').count();
                    if (!hits.isEmpty() || exclamations >= 4 || safe(request.jobDescription()).length() < 60) {
                        triggered = true;
                        evidence = exclamations >= 4 ? "Excessive exclamation marks (" + exclamations + ")" : "Vague or minimal job description";
                    }
                }
                case "RULE_IDENTITY_MISMATCH" -> {
                    boolean chatOnly = keywords.stream().anyMatch(k -> channel.toLowerCase().contains(k));
                    if (chatOnly) {
                        triggered = true;
                        evidence = "Informal messaging channel: " + channel;
                    }
                }
                case "RULE_FAKE_COMPANY_DB" -> {
                    Optional<Company> flaggedCo = companyRepository.findByNameIgnoreCase(request.companyName().trim())
                        .filter(c -> "FLAGGED".equalsIgnoreCase(c.getVerificationStatus()));
                    Optional<Recruiter> flaggedRec = email.isBlank() ? Optional.empty()
                        : recruiterRepository.findByEmailIgnoreCase(email).filter(r -> "FLAGGED".equalsIgnoreCase(r.getVerificationStatus()));
                    if (flaggedCo.isPresent() || flaggedRec.isPresent()) {
                        triggered = true;
                        evidence = "Matched flagged registry entity";
                    }
                }
                default -> {
                    List<String> hits = findMatches(fullText, keywords);
                    if (!hits.isEmpty()) {
                        triggered = true;
                        evidence = "Matched keywords: " + String.join(", ", hits);
                    }
                }
            }

            if (triggered) {
                indicators.add(new IndicatorDto(
                    rule.getRuleCode(), rule.getTitle(), rule.getCategory(),
                    rule.getSeverity(), rule.getWeight(), explanation, evidence.trim()
                ));
            }
        }

        int score = Math.min(100, Math.max(0, indicators.stream().mapToInt(IndicatorDto::scoreContribution).sum()));
        String classification = score >= 60 ? "HIGH_RISK" : (score >= 30 ? "MEDIUM_RISK" : "LOW_RISK");
        String label = switch (classification) {
            case "HIGH_RISK" -> "High-Risk / Potentially Fraudulent Job Posting";
            case "MEDIUM_RISK" -> "Suspicious Job Posting";
            default -> "Potentially Legitimate Job Posting";
        };

        List<String> recommendations = buildRecommendations(classification, missingInfo);
        String summary = String.format(
            "Automated weighted analysis scored %d/100 (%s) across %d triggered indicator(s). Results represent a risk assessment, not definitive legal verification.",
            score, label, indicators.size()
        );

        return new EvaluationOutcome(score, classification, label, summary, indicators, missingInfo, recommendations);
    }

    private List<String> buildRecommendations(String classification, List<String> missingInfo) {
        List<String> recs = new ArrayList<>();
        if ("HIGH_RISK".equals(classification)) {
            recs.add("Do not pay any registration, laptop, or security fees.");
            recs.add("Do not share OTPs, bank PINs, or identity documents.");
            recs.add("Report the suspicious posting through the portal for administrator review.");
        } else if ("MEDIUM_RISK".equals(classification)) {
            recs.add("Verify the opening directly on the official corporate careers website.");
            recs.add("Request communication from an official corporate email domain.");
        } else {
            recs.add("No major scam indicators detected, though independent verification on the employer's website is recommended.");
        }
        if (!missingInfo.isEmpty()) {
            recs.add("Provide missing recruiter or application URL details if available for a fuller evaluation.");
        }
        return recs;
    }

    private List<String> parseKeywords(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private List<String> findMatches(String text, List<String> keywords) {
        String lower = text.toLowerCase();
        return keywords.stream().filter(k -> !k.isBlank() && lower.contains(k.toLowerCase())).limit(4).toList();
    }

    private String detectSalaryAnomaly(String salaryText, String desc) {
        String combined = (salaryText + " " + desc).toLowerCase();
        Matcher daily = DAILY_SALARY_PATTERN.matcher(combined);
        if (daily.find()) {
            double val = Double.parseDouble(daily.group(1).replace(",", ""));
            if (val >= 3500 || (combined.contains("$") && val >= 300)) return daily.group(0).trim();
        }
        boolean entry = combined.contains("data entry") || combined.contains("typing") || combined.contains("no experience");
        Matcher monthly = MONTHLY_SALARY_PATTERN.matcher(combined);
        if (entry && monthly.find()) {
            double val = Double.parseDouble(monthly.group(1).replace(",", ""));
            if (val >= 75000 || (combined.contains("$") && val >= 4500)) return monthly.group(0).trim() + " for entry-level scope";
        }
        return null;
    }

    private String extractEmailDomain(String email) {
        int at = email.indexOf('@');
        return at >= 0 && at < email.length() - 1 ? email.substring(at + 1).toLowerCase().trim() : "";
    }

    private String extractHost(String rawUrl) {
        if (rawUrl.isBlank()) return "";
        try {
            String normalized = rawUrl.matches("(?i)^https?://.*") ? rawUrl : "https://" + rawUrl;
            String host = URI.create(normalized).getHost();
            return host == null ? "" : host.toLowerCase().replaceFirst("^www\\.", "");
        } catch (Exception e) {
            return "";
        }
    }

    private String safe(String val) {
        return val == null ? "" : val.trim();
    }
}
