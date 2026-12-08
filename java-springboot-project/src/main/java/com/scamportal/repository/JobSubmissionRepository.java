package com.scamportal.repository;

import com.scamportal.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface JobSubmissionRepository extends JpaRepository<JobSubmission, Long> {
    List<JobSubmission> findByUserIdOrderByCreatedAtDesc(Long userId);
}
