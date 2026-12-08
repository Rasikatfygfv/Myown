package com.scamportal.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "detection_results")
public class DetectionResult {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submission_id", nullable = false, unique = true)
    private JobSubmission submission;

    @Column(name = "risk_score", nullable = false)
    private Integer riskScore;

    @Column(name = "risk_classification", nullable = false, length = 30)
    private String riskClassification;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(name = "missing_info_json", nullable = false, columnDefinition = "TEXT")
    private String missingInfoJson = "[]";

    @Column(name = "recommendations_json", nullable = false, columnDefinition = "TEXT")
    private String recommendationsJson = "[]";

    @Column(name = "analyzed_at", nullable = false, updatable = false)
    private Instant analyzedAt = Instant.now();

    @OneToMany(mappedBy = "result", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<DetectionIndicator> indicators = new ArrayList<>();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public JobSubmission getSubmission() { return submission; }
    public void setSubmission(JobSubmission submission) { this.submission = submission; }
    public Integer getRiskScore() { return riskScore; }
    public void setRiskScore(Integer riskScore) { this.riskScore = riskScore; }
    public String getRiskClassification() { return riskClassification; }
    public void setRiskClassification(String riskClassification) { this.riskClassification = riskClassification; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getMissingInfoJson() { return missingInfoJson; }
    public void setMissingInfoJson(String missingInfoJson) { this.missingInfoJson = missingInfoJson; }
    public String getRecommendationsJson() { return recommendationsJson; }
    public void setRecommendationsJson(String recommendationsJson) { this.recommendationsJson = recommendationsJson; }
    public Instant getAnalyzedAt() { return analyzedAt; }
    public void setAnalyzedAt(Instant analyzedAt) { this.analyzedAt = analyzedAt; }
    public List<DetectionIndicator> getIndicators() { return indicators; }
    public void setIndicators(List<DetectionIndicator> indicators) { this.indicators = indicators; }
}
