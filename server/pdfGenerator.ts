import PDFDocument from 'pdfkit';

export interface PdfReportPayload {
  resultId: number;
  analyzedAt: string;
  jobTitle: string;
  companyName: string;
  recruiterName: string;
  recruiterEmail: string;
  contactNumber: string;
  salaryOffered: string;
  applicationUrl: string;
  jobLocation: string;
  communicationChannel: string;
  registrationFee: number;
  riskScore: number;
  riskClassification: string;
  summary: string;
  indicators: Array<{
    ruleCode: string;
    indicatorTitle: string;
    category: string;
    severity: string;
    scoreContribution: number;
    explanation: string;
    matchedEvidence: string;
  }>;
  missingInfo: string[];
  recommendations: string[];
}

export function generateAnalysisPdfBuffer(data: PdfReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    const navy = '#0F172A';
    const cobalt = '#1E40AF';
    const slate = '#475569';
    const border = '#CBD5E1';
    const riskColor =
      data.riskClassification === 'HIGH_RISK'
        ? '#DC2626'
        : data.riskClassification === 'MEDIUM_RISK'
          ? '#D97706'
          : '#16A34A';

    // Header Banner
    doc.rect(0, 0, doc.page.width, 92).fill(navy);
    doc
      .fillColor('#FFFFFF')
      .fontSize(18)
      .font('Helvetica-Bold')
      .text('Fake Job & Recruitment Scam Detection Portal', 48, 28);
    doc
      .fillColor('#94A3B8')
      .fontSize(10)
      .font('Helvetica')
      .text(`Risk Assessment Report #${data.resultId}  |  Generated: ${data.analyzedAt}`, 48, 56);

    doc.y = 112;

    // Disclaimer box
    doc
      .roundedRect(48, doc.y, doc.page.width - 96, 36, 4)
      .fillAndStroke('#F8FAFC', border);
    doc
      .fillColor(slate)
      .fontSize(8.5)
      .font('Helvetica')
      .text(
        'Notice: This document presents an automated rule-based risk assessment for educational and screening purposes. It is not definitive legal verification of employer authenticity.',
        58,
        doc.y + 9,
        { width: doc.page.width - 116 }
      );

    doc.y += 50;

    // Risk Score Summary Card
    doc
      .roundedRect(48, doc.y, doc.page.width - 96, 78, 6)
      .fillAndStroke('#FFFFFF', border);
    const boxTop = doc.y;
    doc
      .fillColor(navy)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('Overall Risk Assessment', 62, boxTop + 14);

    doc
      .fillColor(riskColor)
      .fontSize(22)
      .font('Helvetica-Bold')
      .text(`${data.riskScore} / 100`, 62, boxTop + 36);

    const classText = data.riskClassification.replace(/_/g, ' ');
    doc
      .fillColor(riskColor)
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(classText, 170, boxTop + 42);

    doc
      .fillColor(slate)
      .fontSize(9)
      .font('Helvetica')
      .text(data.summary, 280, boxTop + 16, { width: doc.page.width - 344 });

    doc.y = boxTop + 94;

    // Job Submission Details
    doc
      .fillColor(cobalt)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('Submitted Job & Recruiter Details', 48, doc.y);
    doc.moveDown(0.4);

    const rows: Array<[string, string]> = [
      ['Job Title', data.jobTitle],
      ['Company Name', data.companyName],
      ['Recruiter Name', data.recruiterName || 'Not provided'],
      ['Recruiter Email', data.recruiterEmail || 'Not provided'],
      ['Contact Number', data.contactNumber || 'Not provided'],
      ['Salary Offered', data.salaryOffered || 'Not provided'],
      ['Application URL', data.applicationUrl || 'Not provided'],
      ['Job Location', data.jobLocation || 'Not provided'],
      ['Communication Channel', data.communicationChannel || 'Not provided'],
      ['Upfront Fee Declared', String(data.registrationFee || 0)],
    ];

    doc.fontSize(9.5);
    for (const [label, value] of rows) {
      if (doc.y > doc.page.height - 90) doc.addPage();
      const y = doc.y;
      doc.fillColor(slate).font('Helvetica-Bold').text(`${label}:`, 48, y, { width: 145 });
      doc.fillColor(navy).font('Helvetica').text(value, 200, y, { width: doc.page.width - 248 });
      doc.moveDown(0.35);
    }

    doc.moveDown(0.6);

    // Detected Indicators
    if (doc.y > doc.page.height - 120) doc.addPage();
    doc
      .fillColor(cobalt)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text(`Detected Warning Signs (${data.indicators.length})`, 48, doc.y);
    doc.moveDown(0.5);

    if (data.indicators.length === 0) {
      doc
        .fillColor(slate)
        .fontSize(9.5)
        .font('Helvetica')
        .text('No rule-based warning indicators were triggered for the supplied fields.');
      doc.moveDown(0.6);
    } else {
      for (const ind of data.indicators) {
        if (doc.y > doc.page.height - 110) doc.addPage();
        doc
          .fillColor(navy)
          .fontSize(10)
          .font('Helvetica-Bold')
          .text(`[${ind.severity}] ${ind.indicatorTitle} (+${ind.scoreContribution} pts)`, 48);
        doc
          .fillColor(slate)
          .fontSize(9)
          .font('Helvetica')
          .text(`Rule: ${ind.ruleCode} | Category: ${ind.category}`, 48);
        doc.fillColor(navy).fontSize(9).text(ind.explanation, 48);
        if (ind.matchedEvidence) {
          doc.fillColor(slate).fontSize(8.5).text(`Evidence: ${ind.matchedEvidence}`, 48);
        }
        doc.moveDown(0.5);
      }
    }

    // Missing Info
    if (data.missingInfo.length > 0) {
      if (doc.y > doc.page.height - 100) doc.addPage();
      doc
        .fillColor(cobalt)
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('Missing Information (Not Counted as Fraud Evidence)', 48, doc.y);
      doc.moveDown(0.4);
      for (const item of data.missingInfo) {
        doc.fillColor(slate).fontSize(9).font('Helvetica').text(`- ${item}`, 54);
        doc.moveDown(0.2);
      }
      doc.moveDown(0.5);
    }

    // Safety Recommendations
    if (doc.y > doc.page.height - 100) doc.addPage();
    doc
      .fillColor(cobalt)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('Recommended Safety Actions', 48, doc.y);
    doc.moveDown(0.4);
    for (const rec of data.recommendations) {
      doc.fillColor(navy).fontSize(9.5).font('Helvetica').text(`- ${rec}`, 54);
      doc.moveDown(0.25);
    }

    doc.end();
  });
}
