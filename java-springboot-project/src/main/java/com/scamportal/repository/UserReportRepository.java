package com.scamportal.repository;

import com.scamportal.entity.UserReport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;

public interface UserReportRepository extends JpaRepository<UserReport, Long> {
    List<UserReport> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<UserReport> findAllByOrderByCreatedAtDesc();
    boolean existsByDuplicateHashAndCreatedAtAfter(String duplicateHash, Instant since);
    long countByStatus(String status);
}
