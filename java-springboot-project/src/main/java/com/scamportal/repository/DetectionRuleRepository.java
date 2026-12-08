package com.scamportal.repository;

import com.scamportal.entity.DetectionRule;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DetectionRuleRepository extends JpaRepository<DetectionRule, Long> {
    List<DetectionRule> findByIsActiveTrueOrderByIdAsc();
    Optional<DetectionRule> findByRuleCode(String ruleCode);
}
