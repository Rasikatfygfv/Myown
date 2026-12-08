import db from './db.ts';

export interface JobSubmissionInput {
  jobTitle: string;
  companyName: string;
  recruiterName?: string;
  recruiterEmail?: string;
  contactNumber?: string;
  jobDescription: string;
  salaryOffered?: string;
  applicationUrl?: string;
  jobLocation?: string;
  communicationChannel?: string;
  registrationFee?: number;
  additionalDetails?: string;
}

export interface DetectedIndicator {
  ruleCode: string;
  indicatorTitle: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  scoreContribution: number;
  explanation: string;
  matchedEvidence: string;
}

export interface DetectionAssessment {
  riskScore: number;
  riskClassification: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
  classificationLabel: string;
  summary: string;
  indicators: DetectedIndicator[];
  missingInfo: string[];
  recommendations: string[];
}

interface DbRule {
  id: number;
  rule_code: string;
  title: string;
  category: string;
  description: string;
  keywords_json: string;
  weight: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  is_active: number;
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'rediffmail.com',
  'ymail.com',
  'protonmail.com',
  'proton.me',
  'aol.com',
  'icloud.com',
]);

function extractDomainFromEmail(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

function extractHostFromUrl(rawUrl: string): string {
  if (!rawUrl.trim()) return '';
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    return new URL(normalized).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseKeywords(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.map((k) => String(k).toLowerCase()) : [];
  } catch {
    return [];
  }
}

function findMatchingKeywords(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];
  for (const kw of keywords) {
    if (kw && lower.includes(kw)) {
      matched.push(kw);
    }
  }
  return matched;
}

function detectUnrealisticSalary(salaryText: string, description: string): string | null {
  const combined = `${salaryText} ${description}`.toLowerCase();
  // Detect high daily/weekly figures
  const dailyMatch = combined.match(/(?:rs\.?|inr|\$|usd)?\s*(\d[\d,]{3,})\s*(?:\/|\s*per\s*)\s*(?:day|daily|hr|hour)/i);
  if (dailyMatch) {
    const amount = Number(dailyMatch[1].replace(/,/g, ''));
    if (amount >= 3500 || (combined.includes('$') && amount >= 300)) {
      return dailyMatch[0].trim();
    }
  }
  // Detect inflated monthly offers for entry-level / data-entry / no-experience roles
  const isEntryOrVague =
    combined.includes('data entry') ||
    combined.includes('typing') ||
    combined.includes('fresher') ||
    combined.includes('no experience') ||
    combined.includes('part time') ||
    combined.includes('part-time');
  const monthlyMatch = combined.match(/(?:rs\.?|inr|\$|usd)?\s*(\d[\d,]{4,})\s*(?:\/|\s*per\s*)?\s*(?:month|pm|monthly)/i);
  if (isEntryOrVague && monthlyMatch) {
    const amount = Number(monthlyMatch[1].replace(/,/g, ''));
    if (amount >= 75000 || (combined.includes('$') && amount >= 4500)) {
      return `${monthlyMatch[0].trim()} for entry-level/data-entry scope`;
    }
  }
  return null;
}

function detectPoorStructure(description: string): string | null {
  const trimmed = description.trim();
  if (!trimmed) return null;
  const exclamations = (trimmed.match(/!/g) || []).length;
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  const upperCount = (trimmed.match(/[A-Z]/g) || []).length;
  const upperRatio = letters.length > 20 ? upperCount / letters.length : 0;

  if (exclamations >= 4) {
    return `Excessive exclamation marks (${exclamations}) used in job description`;
  }
  if (upperRatio > 0.45 && letters.length > 30) {
    return `Abnormally high uppercase ratio (${Math.round(upperRatio * 100)}%)`;
  }
  if (trimmed.length < 60) {
    return 'Job description is unusually brief (< 60 characters) and lacks concrete responsibilities';
  }
  return null;
}

export function evaluateJobSubmission(input: JobSubmissionInput): DetectionAssessment {
  const activeRules = db
    .prepare('SELECT * FROM detection_rules WHERE is_active = 1 ORDER BY id ASC')
    .all() as DbRule[];

  const indicators: DetectedIndicator[] = [];
  const missingInfo: string[] = [];

  const fullText = [
    input.jobTitle,
    input.companyName,
    input.jobDescription,
    input.salaryOffered || '',
    input.applicationUrl || '',
    input.communicationChannel || '',
    input.additionalDetails || '',
  ].join(' ');

  const recruiterEmail = (input.recruiterEmail || '').trim();
  const emailDomain = extractDomainFromEmail(recruiterEmail);
  const urlHost = extractHostFromUrl(input.applicationUrl || '');
  const feeAmount = Number(input.registrationFee || 0);

  // Separate missing data from actual fraud signals
  if (!recruiterEmail) {
    missingInfo.push('Recruiter email address was not provided — unable to verify domain ownership or webmail usage.');
  }
  if (!(input.applicationUrl || '').trim()) {
    missingInfo.push('Application URL was not provided — unable to inspect destination link security or domain alignment.');
  }
  if (!(input.contactNumber || '').trim()) {
    missingInfo.push('Recruiter contact phone number was not provided.');
  }
  if (!(input.salaryOffered || '').trim()) {
    missingInfo.push('Salary or compensation figure was not specified.');
  }
  if (!(input.jobLocation || '').trim()) {
    missingInfo.push('Job location was not specified.');
  }

  for (const rule of activeRules) {
    const keywords = parseKeywords(rule.keywords_json);
    let matchedEvidence = '';
    let triggered = false;
    let explanation = rule.description;

    switch (rule.rule_code) {
      case 'RULE_UPFRONT_FEE': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        if (feeAmount > 0 || kwMatches.length > 0) {
          triggered = true;
          const evidenceParts: string[] = [];
          if (feeAmount > 0) evidenceParts.push(`Declared registration/processing fee: ${feeAmount}`);
          if (kwMatches.length > 0) evidenceParts.push(`Matched terms: ${kwMatches.slice(0, 4).join(', ')}`);
          matchedEvidence = evidenceParts.join(' | ');
          explanation =
            'Upfront payment indicators were detected. Legitimate employers never require candidates to pay registration, processing, or onboarding fees.';
        }
        break;
      }

      case 'RULE_SENSITIVE_DATA': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        if (kwMatches.length > 0) {
          triggered = true;
          matchedEvidence = `Matched sensitive credential terms: ${kwMatches.slice(0, 4).join(', ')}`;
          explanation =
            'The posting or communication mentions OTPs, banking PINs, passwords, or card credentials, which is a strong indicator of identity or financial theft.';
        }
        break;
      }

      case 'RULE_UNREALISTIC_SALARY': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        const salaryAnomaly = detectUnrealisticSalary(input.salaryOffered || '', input.jobDescription);
        if (kwMatches.length > 0 || salaryAnomaly) {
          triggered = true;
          matchedEvidence = salaryAnomaly || `Matched compensation claims: ${kwMatches.slice(0, 3).join(', ')}`;
          explanation =
            'Offered compensation appears disproportionate relative to the described role scope or uses guaranteed-income bait phrases.';
        }
        break;
      }

      case 'RULE_NO_INTERVIEW': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        if (kwMatches.length > 0) {
          triggered = true;
          matchedEvidence = `Matched bypass phrasing: ${kwMatches.slice(0, 4).join(', ')}`;
          explanation =
            'The posting indicates instant selection or direct offer letters without a formal technical or HR interview process.';
        }
        break;
      }

      case 'RULE_FREE_EMAIL': {
        if (emailDomain && (FREE_EMAIL_DOMAINS.has(emailDomain) || keywords.includes(emailDomain))) {
          triggered = true;
          matchedEvidence = `Recruiter email uses free webmail domain: @${emailDomain}`;
          explanation =
            `The recruiter contact (${recruiterEmail}) uses a free public webmail provider instead of a verified corporate domain.`;
        }
        break;
      }

      case 'RULE_SUSPICIOUS_DOMAIN': {
        const domainTarget = `${emailDomain} ${urlHost}`.trim();
        const kwMatches = domainTarget ? findMatchingKeywords(domainTarget, keywords) : [];
        // Check if company name has a verified record with a different domain
        const verifiedCompany = db
          .prepare("SELECT domain FROM companies WHERE lower(name) = lower(?) AND verification_status = 'VERIFIED'")
          .get(input.companyName.trim()) as { domain: string } | undefined;
        let impersonation = '';
        if (verifiedCompany && verifiedCompany.domain && emailDomain && !emailDomain.endsWith(verifiedCompany.domain) && !FREE_EMAIL_DOMAINS.has(emailDomain)) {
          impersonation = `Email domain @${emailDomain} does not match verified corporate domain @${verifiedCompany.domain}`;
        }
        if (kwMatches.length > 0 || impersonation) {
          triggered = true;
          matchedEvidence = impersonation || `Suspicious domain pattern matched: ${kwMatches.join(', ')}`;
          explanation =
            'The recruiter email or application link uses a lookalike domain, high-risk TLD, or domain that conflicts with the claimed organization.';
        }
        break;
      }

      case 'RULE_SUSPICIOUS_LINK': {
        const urlLower = (input.applicationUrl || '').trim().toLowerCase();
        const kwMatches = findMatchingKeywords(`${urlLower} ${input.jobDescription} ${input.additionalDetails || ''}`, keywords);
        const isRawIp = /^https?:\/\/\d{1,3}(\.\d{1,3}){3}/.test(urlLower);
        if (kwMatches.length > 0 || isRawIp) {
          triggered = true;
          matchedEvidence = isRawIp
            ? `Raw IP address used in application URL: ${input.applicationUrl}`
            : `Suspicious link/channel indicator: ${kwMatches.slice(0, 3).join(', ')}`;
          explanation =
            'The application directs candidates through shortened URLs, unencrypted HTTP, chat group invites, or unverified third-party forms instead of a corporate career page.';
        }
        break;
      }

      case 'RULE_URGENT_PRESSURE': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        if (kwMatches.length > 0) {
          triggered = true;
          matchedEvidence = `Urgency phrasing detected: ${kwMatches.slice(0, 4).join(', ')}`;
          explanation =
            'Artificial urgency or guaranteed-placement pressure is used to discourage applicants from verifying the employer.';
        }
        break;
      }

      case 'RULE_WFH_ADVANCE': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        const hasWfh = kwMatches.some((k) => k.includes('work from home') || k.includes('data entry') || k.includes('typing'));
        const hasAdvance =
          feeAmount > 0 ||
          kwMatches.some((k) => k.includes('deposit') || k.includes('charge') || k.includes('payment'));
        if (hasWfh && hasAdvance) {
          triggered = true;
          matchedEvidence = `Work-from-home role paired with advance payment indicator (${kwMatches.slice(0, 4).join(', ')})`;
          explanation =
            'Remote data-entry or typing postings paired with equipment, ID card, or onboarding charges strongly correlate with recruitment fraud.';
        }
        break;
      }

      case 'RULE_POOR_STRUCTURE': {
        const kwMatches = findMatchingKeywords(fullText, keywords);
        const structuralIssue = detectPoorStructure(input.jobDescription);
        if (kwMatches.length > 0 || structuralIssue) {
          triggered = true;
          matchedEvidence = structuralIssue || `Vague phrasing: ${kwMatches.slice(0, 3).join(', ')}`;
          explanation =
            'The job description exhibits formatting anomalies, excessive urgency punctuation, or lacks concrete professional duties.';
        }
        break;
      }

      case 'RULE_IDENTITY_MISMATCH': {
        const channel = (input.communicationChannel || '').toLowerCase();
        const informalChannel = keywords.some((k) => channel.includes(k));
        const companyTokens = normalizeToken(input.companyName);
        let domainConflict = '';
        if (emailDomain && urlHost && !FREE_EMAIL_DOMAINS.has(emailDomain)) {
          const emailRoot = emailDomain.split('.').slice(-2).join('.');
          const urlRoot = urlHost.split('.').slice(-2).join('.');
          if (emailRoot && urlRoot && emailRoot !== urlRoot && companyTokens.length > 3 && !urlRoot.includes(companyTokens.slice(0, 4))) {
            domainConflict = `Recruiter email host (${emailRoot}) differs from application link host (${urlRoot})`;
          }
        }
        if (informalChannel || domainConflict) {
          triggered = true;
          matchedEvidence = domainConflict || `Primary hiring channel is informal messaging (${input.communicationChannel})`;
          explanation =
            'Communication relies exclusively on informal chat apps or exhibits host inconsistencies across recruiter email, company name, and application URL.';
        }
        break;
      }

      case 'RULE_FAKE_COMPANY_DB': {
        const flaggedCompany = db
          .prepare("SELECT name, reported_count FROM companies WHERE lower(name) = lower(?) AND verification_status = 'FLAGGED'")
          .get(input.companyName.trim()) as { name: string; reported_count: number } | undefined;
        const flaggedRecruiter = recruiterEmail
          ? (db
              .prepare("SELECT email, report_count FROM recruiters WHERE lower(email) = lower(?) AND verification_status = 'FLAGGED'")
              .get(recruiterEmail) as { email: string; report_count: number } | undefined)
          : undefined;
        if (flaggedCompany || flaggedRecruiter) {
          triggered = true;
          const parts: string[] = [];
          if (flaggedCompany) parts.push(`Company "${flaggedCompany.name}" is flagged (${flaggedCompany.reported_count} reports)`);
          if (flaggedRecruiter) parts.push(`Recruiter "${flaggedRecruiter.email}" is flagged (${flaggedRecruiter.report_count} reports)`);
          matchedEvidence = parts.join(' | ');
          explanation =
            'Submitted company or recruiter matches verified high-risk records in the portal threat registry.';
        }
        break;
      }

      default: {
        // Custom administrator-created rules use keyword matching dynamically
        if (keywords.length > 0) {
          const kwMatches = findMatchingKeywords(fullText, keywords);
          if (kwMatches.length > 0) {
            triggered = true;
            matchedEvidence = `Matched custom rule keywords: ${kwMatches.slice(0, 5).join(', ')}`;
          }
        }
        break;
      }
    }

    if (triggered) {
      indicators.push({
        ruleCode: rule.rule_code,
        indicatorTitle: rule.title,
        category: rule.category,
        severity: rule.severity,
        scoreContribution: rule.weight,
        explanation,
        matchedEvidence,
      });
    }
  }

  const rawScore = indicators.reduce((sum, item) => sum + item.scoreContribution, 0);
  const riskScore = Math.min(100, Math.max(0, rawScore));

  let riskClassification: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' = 'LOW_RISK';
  let classificationLabel = 'Potentially Legitimate Job Posting';
  if (riskScore >= 60) {
    riskClassification = 'HIGH_RISK';
    classificationLabel = 'High-Risk / Potentially Fraudulent Job Posting';
  } else if (riskScore >= 30) {
    riskClassification = 'MEDIUM_RISK';
    classificationLabel = 'Suspicious Job Posting';
  }

  const recommendations: string[] = [];
  if (riskClassification === 'HIGH_RISK') {
    recommendations.push('Do not transfer any money, registration fees, or security deposits under any circumstances.');
    recommendations.push('Do not share bank details, OTPs, passwords, or identity documents via chat apps or unverified forms.');
    recommendations.push('Report this job posting and recruiter through the portal so administrators can review and warn others.');
  } else if (riskClassification === 'MEDIUM_RISK') {
    recommendations.push('Verify the job listing directly on the official corporate careers website before responding.');
    recommendations.push('Request communication from an official corporate email domain and insist on a live structured interview.');
    recommendations.push('Avoid clicking shortened URLs or submitting sensitive personal identifiers prematurely.');
  } else {
    recommendations.push('No major scam indicators were detected by active rules, though you should still confirm the role on the company website.');
    recommendations.push('Ensure all interviews and offer letters come through verified corporate channels.');
  }

  if (missingInfo.length > 0) {
    recommendations.push('Supply missing recruiter contact details or application links if available to improve assessment completeness.');
  }

  const summary =
    `Automated rule-based evaluation assigned a risk score of ${riskScore}/100 (${classificationLabel}), triggering ${indicators.length} rule indicator(s) with ${missingInfo.length} missing field notice(s). This result is an explainable risk assessment and does not constitute definitive legal verification.`;

  return {
    riskScore,
    riskClassification,
    classificationLabel,
    summary,
    indicators,
    missingInfo,
    recommendations,
  };
}
