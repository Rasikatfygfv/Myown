package com.scamportal.repository;

import com.scamportal.entity.DetectionResult;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DetectionResultRepository extends JpaRepository<DetectionResult, Long> {
    long countByRiskClassification(String riskClassification);
}
