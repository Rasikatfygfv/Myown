package com.scamportal.repository;

import com.scamportal.entity.DetectionIndicator;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface DetectionIndicatorRepository extends JpaRepository<DetectionIndicator, Long> {
    @Query("SELECT d.indicatorTitle, COUNT(d) FROM DetectionIndicator d GROUP BY d.indicatorTitle ORDER BY COUNT(d) DESC")
    List<Object[]> findTopIndicatorCounts();
}
