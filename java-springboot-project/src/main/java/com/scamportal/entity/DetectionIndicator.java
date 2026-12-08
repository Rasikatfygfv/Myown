package com.scamportal.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "detection_indicators")
public class DetectionIndicator {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "result_id", nullable = false)
    private DetectionResult result;

    @Column(name = "rule_code", nullable = false, length = 64)
    private String ruleCode;

    @Column(name = "indicator_title", nullable = false, length = 200)
    private String indicatorTitle;

    @Column(nullable = false, length = 100)
    private String category;

    @Column(nullable = false, length = 20)
    private String severity;

    @Column(name = "score_contribution", nullable = false)
    private Integer scoreContribution;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "matched_evidence", columnDefinition = "TEXT")
    private String matchedEvidence;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public DetectionResult getResult() { return result; }
    public void setResult(DetectionResult result) { this.result = result; }
    public String getRuleCode() { return ruleCode; }
    public void setRuleCode(String ruleCode) { this.ruleCode = ruleCode; }
    public String getIndicatorTitle() { return indicatorTitle; }
    public void setIndicatorTitle(String indicatorTitle) { this.indicatorTitle = indicatorTitle; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public Integer getScoreContribution() { return scoreContribution; }
    public void setScoreContribution(Integer scoreContribution) { this.scoreContribution = scoreContribution; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getMatchedEvidence() { return matchedEvidence; }
    public void setMatchedEvidence(String matchedEvidence) { this.matchedEvidence = matchedEvidence; }
}
