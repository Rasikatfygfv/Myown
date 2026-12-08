package com.scamportal.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfWriter;
import com.scamportal.entity.DetectionIndicator;
import com.scamportal.entity.DetectionResult;
import com.scamportal.entity.JobSubmission;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.util.List;

@Service
public class PdfReportService {
    public byte[] generatePdf(DetectionResult result, JobSubmission submission, List<DetectionIndicator> indicators) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 48, 48, 48, 48);
        PdfWriter.getInstance(doc, out);
        doc.open();

        Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, new Color(15, 23, 42));
        Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, new Color(30, 64, 175));
        Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 10, new Color(30, 41, 59));
        Font mutedFont = FontFactory.getFont(FontFactory.HELVETICA, 9, new Color(100, 116, 139));

        doc.add(new Paragraph("Fake Job & Recruitment Scam Detection Portal", titleFont));
        doc.add(new Paragraph("Assessment Report #" + result.getId() + " | Analyzed: " + result.getAnalyzedAt(), mutedFont));
        doc.add(Chunk.NEWLINE);
        doc.add(new Paragraph("Notice: Automated risk assessment for screening purposes only, not definitive legal verification.", mutedFont));
        doc.add(Chunk.NEWLINE);

        doc.add(new Paragraph("Overall Risk Score: " + result.getRiskScore() + " / 100 (" + result.getRiskClassification() + ")", sectionFont));
        doc.add(new Paragraph(result.getSummary(), bodyFont));
        doc.add(Chunk.NEWLINE);

        doc.add(new Paragraph("Submitted Job Details", sectionFont));
        doc.add(new Paragraph("Job Title: " + submission.getJobTitle(), bodyFont));
        doc.add(new Paragraph("Company Name: " + submission.getCompanyName(), bodyFont));
        doc.add(new Paragraph("Recruiter Email: " + (submission.getRecruiterEmail() == null ? "Not provided" : submission.getRecruiterEmail()), bodyFont));
        doc.add(new Paragraph("Salary Offered: " + (submission.getSalaryOffered() == null ? "Not provided" : submission.getSalaryOffered()), bodyFont));
        doc.add(new Paragraph("Registration Fee: " + submission.getRegistrationFee(), bodyFont));
        doc.add(Chunk.NEWLINE);

        doc.add(new Paragraph("Detected Warning Signs (" + indicators.size() + ")", sectionFont));
        for (DetectionIndicator ind : indicators) {
            doc.add(new Paragraph("[" + ind.getSeverity() + "] " + ind.getIndicatorTitle() + " (+" + ind.getScoreContribution() + " pts)", bodyFont));
            doc.add(new Paragraph("Explanation: " + ind.getExplanation(), mutedFont));
        }

        doc.close();
        return out.toByteArray();
    }
}
