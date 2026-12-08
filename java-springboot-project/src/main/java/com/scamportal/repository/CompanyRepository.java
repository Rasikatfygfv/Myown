package com.scamportal.repository;

import com.scamportal.entity.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, Long> {
    Optional<Company> findByNameIgnoreCase(String name);

    @Query("SELECT c FROM Company c WHERE (:q IS NULL OR LOWER(c.name) LIKE LOWER(CONCAT('%', :q, '%')) OR LOWER(c.domain) LIKE LOWER(CONCAT('%', :q, '%'))) AND (:status IS NULL OR c.verificationStatus = :status) ORDER BY c.reportedCount DESC, c.name ASC")
    List<Company> searchCompanies(@Param("q") String q, @Param("status") String status);
}
