package com.scamportal.controller;

import com.scamportal.entity.Company;
import com.scamportal.entity.Recruiter;
import com.scamportal.repository.CompanyRepository;
import com.scamportal.repository.RecruiterRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {
    private final CompanyRepository companyRepository;
    private final RecruiterRepository recruiterRepository;

    public CompanyController(CompanyRepository companyRepository, RecruiterRepository recruiterRepository) {
        this.companyRepository = companyRepository;
        this.recruiterRepository = recruiterRepository;
    }

    @GetMapping
    public Map<String, Object> search(@RequestParam(required = false) String q, @RequestParam(required = false) String status) {
        List<Company> companies = companyRepository.searchCompanies(
            q == null || q.isBlank() ? null : q.trim(),
            status == null || status.isBlank() ? null : status.trim().toUpperCase()
        );
        List<Recruiter> recruiters = recruiterRepository.findAll();
        return Map.of("companies", companies, "recruiters", recruiters);
    }
}
