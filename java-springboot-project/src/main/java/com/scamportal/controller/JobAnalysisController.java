package com.scamportal.controller;

import com.scamportal.dto.JobAnalysisDtos.*;
import com.scamportal.entity.AnalysisHistory;
import com.scamportal.entity.DetectionResult;
import com.scamportal.exception.ResourceNotFoundException;
import com.scamportal.repository.AnalysisHistoryRepository;
import com.scamportal.repository.DetectionResultRepository;
import com.scamportal.service.JobAnalysisService;
import com.scamportal.service.PdfReportService;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class JobAnalysisController {
    private final JobAnalysisService jobAnalysisService;
    private final AnalysisHistoryRepository historyRepository;
    private final DetectionResultRepository resultRepository;
    private final PdfReportService pdfReportService;

    public JobAnalysisController(
        JobAnalysisService jobAnalysisService,
        AnalysisHistoryRepository historyRepository,
        DetectionResultRepository resultRepository,
        PdfReportService pdfReportService
    ) {
        this.jobAnalysisService = jobAnalysisService;
        this.historyRepository = historyRepository;
        this.resultRepository = resultRepository;
        this.pdfReportService = pdfReportService;
    }

    @PostMapping("/jobs/analyze")
    public ResponseEntity<JobAnalysisResponse> analyze(Authentication auth, @Valid @RequestBody JobAnalysisRequest req) throws Exception {
        return ResponseEntity.status(HttpStatus.CREATED).body(jobAnalysisService.analyzeAndSave(auth.getName(), req));
    }

    @GetMapping("/history")
    public List<AnalysisHistory> history(Authentication auth) {
        return jobAnalysisService.getUserHistory(auth.getName());
    }

    @PatchMapping("/history/{id}/bookmark")
    public Map<String, Boolean> toggleBookmark(Authentication auth, @PathVariable Long id) {
        AnalysisHistory h = historyRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("History entry not found"));
        if (!h.getUser().getEmail().equalsIgnoreCase(auth.getName())) throw new AccessDeniedException("Denied");
        h.setIsBookmarked(!Boolean.TRUE.equals(h.getIsBookmarked()));
        historyRepository.save(h);
        return Map.of("isBookmarked", h.getIsBookmarked());
    }

    @DeleteMapping("/history/{id}")
    public Map<String, String> deleteHistory(Authentication auth, @PathVariable Long id) {
        AnalysisHistory h = historyRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("History entry not found"));
        if (!h.getUser().getEmail().equalsIgnoreCase(auth.getName())) throw new AccessDeniedException("Denied");
        historyRepository.delete(h);
        return Map.of("message", "Analysis removed.");
    }

    @GetMapping("/analyses/{resultId}/pdf")
    public ResponseEntity<byte[]> downloadPdf(Authentication auth, @PathVariable Long resultId) {
        DetectionResult result = resultRepository.findById(resultId).orElseThrow(() -> new ResourceNotFoundException("Result not found"));
        boolean isOwner = result.getSubmission().getUser().getEmail().equalsIgnoreCase(auth.getName());
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!isOwner && !isAdmin) throw new AccessDeniedException("Denied");

        byte[] pdf = pdfReportService.generatePdf(result, result.getSubmission(), result.getIndicators());
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename("scam-risk-report-" + resultId + ".pdf").build());
        return new ResponseEntity<>(pdf, headers, HttpStatus.OK);
    }
}
