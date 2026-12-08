import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import JSZip from 'jszip';
import multer from 'multer';
import path from 'path';
import { requireAdmin, requireAuth, signToken, type AuthenticatedRequest } from './auth.ts';
import db from './db.ts';
import { evaluateJobSubmission } from './detectionEngine.ts';
import { generateAnalysisPdfBuffer } from './pdfGenerator.ts';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME_EXT[file.mimetype] || '.bin';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      cb(new Error('Unsupported file type. Only PNG, JPG, WEBP, and PDF files up to 5MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // ---------------- AUTHENTICATION ----------------

  router.get('/auth/admin-status', (_req, res) => {
    const adminRow = db
      .prepare("SELECT COUNT(*) as count FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name = 'ROLE_ADMIN'")
      .get() as { count: number };
    res.json({
      hasAdminAccount: adminRow.count > 0,
      envPasscodeConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
    });
  });

  router.post('/auth/bootstrap-admin', async (req, res) => {
    try {
      const { fullName, email, password, passcode } = req.body || {};
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

      const adminExists = db
        .prepare("SELECT COUNT(*) as count FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name = 'ROLE_ADMIN'")
        .get() as { count: number };

      if (adminExists.count > 0) {
        res.status(409).json({ error: 'An administrator account has already been configured. Please sign in.' });
        return;
      }

      if (envPasscode && passcode !== envPasscode) {
        res.status(403).json({ error: 'Invalid administrator setup passcode.' });
        return;
      }

      if (!fullName || String(fullName).trim().length < 2) {
        res.status(400).json({ error: 'Administrator full name is required.' });
        return;
      }
      if (!email || !isValidEmail(String(email))) {
        res.status(400).json({ error: 'A valid administrator email address is required.' });
        return;
      }
      if (!password || String(password).length < 8) {
        res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
        return;
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const existingEmail = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
      if (existingEmail) {
        res.status(409).json({ error: 'That email address is already registered.' });
        return;
      }

      const adminRole = db.prepare("SELECT id FROM roles WHERE name = 'ROLE_ADMIN'").get() as { id: number };
      const hash = await bcrypt.hash(String(password), 10);

      const info = db
        .prepare(
          'INSERT INTO users (full_name, email, password_hash, role_id, institution_or_org, is_active) VALUES (?, ?, ?, ?, ?, 1)'
        )
        .run(String(fullName).trim(), normalizedEmail, hash, adminRole.id, 'Portal Security Administration');

      const authUser = {
        id: Number(info.lastInsertRowid),
        email: normalizedEmail,
        fullName: String(fullName).trim(),
        role: 'ROLE_ADMIN' as const,
      };
      const token = signToken(authUser);
      res.status(201).json({ token, user: authUser });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to configure administrator account.' });
    }
  });

  router.post('/auth/register', async (req, res) => {
    try {
      const { fullName, email, password, phone, institutionOrOrg } = req.body || {};
      if (!fullName || String(fullName).trim().length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      if (!email || !isValidEmail(String(email))) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!password || String(password).length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const userRole = db.prepare("SELECT id FROM roles WHERE name = 'ROLE_USER'").get() as { id: number };
      const hash = await bcrypt.hash(String(password), 10);
      const info = db
        .prepare(
          'INSERT INTO users (full_name, email, password_hash, role_id, phone, institution_or_org, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
        )
        .run(
          String(fullName).trim(),
          normalizedEmail,
          hash,
          userRole.id,
          String(phone || '').trim(),
          String(institutionOrOrg || '').trim()
        );

      const userId = Number(info.lastInsertRowid);
      db.prepare(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)'
      ).run(
        userId,
        'Welcome to the Scam Detection Portal',
        'Submit any suspicious job posting or recruitment message to receive an explainable risk assessment and safety checklist.',
        'INFO'
      );

      const authUser = {
        id: userId,
        email: normalizedEmail,
        fullName: String(fullName).trim(),
        role: 'ROLE_USER' as const,
      };
      const token = signToken(authUser);
      res.status(201).json({ token, user: authUser });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Registration failed.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body || {};
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const row = db
        .prepare(
          `SELECT u.id, u.full_name, u.email, u.password_hash, u.is_active, u.phone, u.institution_or_org, r.name as role_name
           FROM users u JOIN roles r ON u.role_id = r.id WHERE lower(u.email) = ?`
        )
        .get(normalizedEmail) as
        | {
            id: number;
            full_name: string;
            email: string;
            password_hash: string;
            is_active: number;
            phone: string;
            institution_or_org: string;
            role_name: 'ROLE_USER' | 'ROLE_ADMIN';
          }
        | undefined;

      if (!row || row.password_hash === '!LOCKED_ARCHIVE!') {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (row.is_active !== 1) {
        res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
        return;
      }

      const envAdminPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      const isEnvOverrideMatch =
        row.role_name === 'ROLE_ADMIN' && Boolean(envAdminPasscode) && String(password) === envAdminPasscode;

      const validPassword = isEnvOverrideMatch || (await bcrypt.compare(String(password), row.password_hash));
      if (!validPassword) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const authUser = {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        role: row.role_name,
      };
      const token = signToken(authUser);
      res.json({
        token,
        user: {
          ...authUser,
          phone: row.phone,
          institutionOrOrg: row.institution_or_org,
        },
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Login failed.' });
    }
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare(
        `SELECT u.id, u.full_name, u.email, u.phone, u.institution_or_org, u.created_at, r.name as role_name
         FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`
      )
      .get(req.user!.id) as {
      id: number;
      full_name: string;
      email: string;
      phone: string;
      institution_or_org: string;
      created_at: string;
      role_name: 'ROLE_USER' | 'ROLE_ADMIN';
    };

    res.json({
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      institutionOrOrg: row.institution_or_org,
      createdAt: row.created_at,
      role: row.role_name,
    });
  });

  router.put('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { fullName, phone, institutionOrOrg, currentPassword, newPassword } = req.body || {};
      if (!fullName || String(fullName).trim().length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }

      if (newPassword) {
        if (String(newPassword).length < 8) {
          res.status(400).json({ error: 'New password must be at least 8 characters.' });
          return;
        }
        const userRow = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as {
          password_hash: string;
        };
        const matches = await bcrypt.compare(String(currentPassword || ''), userRow.password_hash);
        if (!matches) {
          res.status(400).json({ error: 'Current password is incorrect.' });
          return;
        }
        const newHash = await bcrypt.hash(String(newPassword), 10);
        db.prepare('UPDATE users SET full_name = ?, phone = ?, institution_or_org = ?, password_hash = ? WHERE id = ?').run(
          String(fullName).trim(),
          String(phone || '').trim(),
          String(institutionOrOrg || '').trim(),
          newHash,
          req.user!.id
        );
      } else {
        db.prepare('UPDATE users SET full_name = ?, phone = ?, institution_or_org = ? WHERE id = ?').run(
          String(fullName).trim(),
          String(phone || '').trim(),
          String(institutionOrOrg || '').trim(),
          req.user!.id
        );
      }

      res.json({ message: 'Profile updated successfully.' });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to update profile.' });
    }
  });

  // ---------------- PUBLIC OVERVIEW & VERIFICATION ----------------

  router.get('/public/stats', (_req, res) => {
    const totals = db
      .prepare(
        `SELECT
          COUNT(*) as totalAnalyses,
          SUM(CASE WHEN risk_classification = 'LOW_RISK' THEN 1 ELSE 0 END) as lowRiskCount,
          SUM(CASE WHEN risk_classification = 'MEDIUM_RISK' THEN 1 ELSE 0 END) as mediumRiskCount,
          SUM(CASE WHEN risk_classification = 'HIGH_RISK' THEN 1 ELSE 0 END) as highRiskCount
        FROM detection_results`
      )
      .get() as {
      totalAnalyses: number;
      lowRiskCount: number;
      mediumRiskCount: number;
      highRiskCount: number;
    };

    const companyStats = db
      .prepare(
        `SELECT
          SUM(CASE WHEN verification_status = 'VERIFIED' THEN 1 ELSE 0 END) as verifiedCompanies,
          SUM(CASE WHEN verification_status = 'FLAGGED' THEN 1 ELSE 0 END) as flaggedCompanies
        FROM companies`
      )
      .get() as { verifiedCompanies: number; flaggedCompanies: number };

    const topIndicators = db
      .prepare(
        `SELECT indicator_title as title, category, COUNT(*) as count
         FROM detection_indicators
         GROUP BY indicator_title, category
         ORDER BY count DESC
         LIMIT 6`
      )
      .all();

    res.json({
      totalAnalyses: totals.totalAnalyses || 0,
      lowRiskCount: totals.lowRiskCount || 0,
      mediumRiskCount: totals.mediumRiskCount || 0,
      highRiskCount: totals.highRiskCount || 0,
      verifiedCompanies: companyStats.verifiedCompanies || 0,
      flaggedCompanies: companyStats.flaggedCompanies || 0,
      topIndicators,
    });
  });

  router.get('/companies', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim().toUpperCase();

    let sql = 'SELECT * FROM companies WHERE 1=1';
    const params: unknown[] = [];

    if (q) {
      sql += ' AND (lower(name) LIKE ? OR lower(domain) LIKE ? OR lower(industry) LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status && ['VERIFIED', 'UNVERIFIED', 'UNDER_REVIEW', 'FLAGGED'].includes(status)) {
      sql += ' AND verification_status = ?';
      params.push(status);
    }
    sql += ' ORDER BY reported_count DESC, name ASC';

    const companies = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const recruiters = db
      .prepare(
        `SELECT r.*, c.name as company_name
         FROM recruiters r LEFT JOIN companies c ON r.company_id = c.id
         ORDER BY r.report_count DESC, r.name ASC`
      )
      .all();

    res.json({ companies, recruiters });
  });

  // ---------------- JOB ANALYSIS & HISTORY ----------------

  router.post('/jobs/analyze', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const jobTitle = String(body.jobTitle || '').trim();
      const companyName = String(body.companyName || '').trim();
      const recruiterName = String(body.recruiterName || '').trim();
      const recruiterEmail = String(body.recruiterEmail || '').trim();
      const contactNumber = String(body.contactNumber || '').trim();
      const jobDescription = String(body.jobDescription || '').trim();
      const salaryOffered = String(body.salaryOffered || '').trim();
      const applicationUrl = String(body.applicationUrl || '').trim();
      const jobLocation = String(body.jobLocation || '').trim();
      const communicationChannel = String(body.communicationChannel || '').trim();
      const registrationFee = Number(body.registrationFee || 0);
      const additionalDetails = String(body.additionalDetails || '').trim();

      if (jobTitle.length < 2) {
        res.status(400).json({ error: 'Job title is required.' });
        return;
      }
      if (companyName.length < 2) {
        res.status(400).json({ error: 'Company name is required.' });
        return;
      }
      if (jobDescription.length < 20) {
        res.status(400).json({ error: 'Please provide at least 20 characters in the job description.' });
        return;
      }
      if (recruiterEmail && !isValidEmail(recruiterEmail)) {
        res.status(400).json({ error: 'Recruiter email format is invalid.' });
        return;
      }
      if (applicationUrl && !isSafeHttpUrl(applicationUrl)) {
        res.status(400).json({ error: 'Application URL must be a valid http:// or https:// address.' });
        return;
      }
      if (Number.isNaN(registrationFee) || registrationFee < 0) {
        res.status(400).json({ error: 'Registration fee must be 0 or greater.' });
        return;
      }

      const assessment = evaluateJobSubmission({
        jobTitle,
        companyName,
        recruiterName,
        recruiterEmail,
        contactNumber,
        jobDescription,
        salaryOffered,
        applicationUrl,
        jobLocation,
        communicationChannel,
        registrationFee,
        additionalDetails,
      });

      const tx = db.transaction(() => {
        const subInfo = db
          .prepare(
            `INSERT INTO job_submissions
             (user_id, job_title, company_name, recruiter_name, recruiter_email, contact_number, job_description, salary_offered, application_url, job_location, communication_channel, registration_fee, additional_details)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            req.user!.id,
            jobTitle,
            companyName,
            recruiterName,
            recruiterEmail,
            contactNumber,
            jobDescription,
            salaryOffered,
            applicationUrl,
            jobLocation,
            communicationChannel,
            registrationFee,
            additionalDetails
          );

        const submissionId = Number(subInfo.lastInsertRowid);
        const resInfo = db
          .prepare(
            `INSERT INTO detection_results
             (submission_id, risk_score, risk_classification, summary, missing_info_json, recommendations_json)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(
            submissionId,
            assessment.riskScore,
            assessment.riskClassification,
            assessment.summary,
            JSON.stringify(assessment.missingInfo),
            JSON.stringify(assessment.recommendations)
          );

        const resultId = Number(resInfo.lastInsertRowid);
        const insertInd = db.prepare(
          `INSERT INTO detection_indicators
           (result_id, rule_code, indicator_title, category, severity, score_contribution, explanation, matched_evidence)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const ind of assessment.indicators) {
          insertInd.run(
            resultId,
            ind.ruleCode,
            ind.indicatorTitle,
            ind.category,
            ind.severity,
            ind.scoreContribution,
            ind.explanation,
            ind.matchedEvidence
          );
        }

        const histInfo = db
          .prepare('INSERT INTO analysis_history (user_id, submission_id, result_id, is_bookmarked) VALUES (?, ?, ?, 0)')
          .run(req.user!.id, submissionId, resultId);

        return { submissionId, resultId, historyId: Number(histInfo.lastInsertRowid) };
      });

      const saved = tx();
      res.status(201).json({
        resultId: saved.resultId,
        submissionId: saved.submissionId,
        historyId: saved.historyId,
        ...assessment,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Job analysis failed.' });
    }
  });

  router.get('/history', requireAuth, (req: AuthenticatedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const risk = String(req.query.risk || '').trim().toUpperCase();
    const bookmarkedOnly = req.query.bookmarked === 'true';

    let sql = `
      SELECT h.id as history_id, h.is_bookmarked, h.created_at,
             s.id as submission_id, s.job_title, s.company_name, s.recruiter_email, s.job_location, s.registration_fee,
             r.id as result_id, r.risk_score, r.risk_classification, r.analyzed_at
      FROM analysis_history h
      JOIN job_submissions s ON h.submission_id = s.id
      JOIN detection_results r ON h.result_id = r.id
      WHERE h.user_id = ?
    `;
    const params: unknown[] = [req.user!.id];

    if (q) {
      sql += ' AND (lower(s.job_title) LIKE ? OR lower(s.company_name) LIKE ? OR lower(s.recruiter_email) LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (risk && ['LOW_RISK', 'MEDIUM_RISK', 'HIGH_RISK'].includes(risk)) {
      sql += ' AND r.risk_classification = ?';
      params.push(risk);
    }
    if (bookmarkedOnly) {
      sql += ' AND h.is_bookmarked = 1';
    }
    sql += ' ORDER BY h.created_at DESC';

    const rows = db.prepare(sql).all(...params);
    res.json({ items: rows });
  });

  router.get('/history/:resultId', requireAuth, (req: AuthenticatedRequest, res) => {
    const resultId = Number(req.params.resultId);
    const row = db
      .prepare(
        `SELECT r.*, s.*, h.id as history_id, h.is_bookmarked, h.user_id as owner_id
         FROM detection_results r
         JOIN job_submissions s ON r.submission_id = s.id
         JOIN analysis_history h ON h.result_id = r.id
         WHERE r.id = ?`
      )
      .get(resultId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Analysis report not found.' });
      return;
    }

    if (row.owner_id !== req.user!.id && req.user!.role !== 'ROLE_ADMIN') {
      res.status(403).json({ error: 'You do not have permission to view this analysis report.' });
      return;
    }

    const indicators = db
      .prepare('SELECT * FROM detection_indicators WHERE result_id = ? ORDER BY score_contribution DESC')
      .all(resultId);

    res.json({
      resultId,
      historyId: row.history_id,
      isBookmarked: Boolean(row.is_bookmarked),
      analyzedAt: row.analyzed_at,
      riskScore: row.risk_score,
      riskClassification: row.risk_classification,
      summary: row.summary,
      missingInfo: JSON.parse(String(row.missing_info_json || '[]')),
      recommendations: JSON.parse(String(row.recommendations_json || '[]')),
      submission: {
        jobTitle: row.job_title,
        companyName: row.company_name,
        recruiterName: row.recruiter_name,
        recruiterEmail: row.recruiter_email,
        contactNumber: row.contact_number,
        jobDescription: row.job_description,
        salaryOffered: row.salary_offered,
        applicationUrl: row.application_url,
        jobLocation: row.job_location,
        communicationChannel: row.communication_channel,
        registrationFee: row.registration_fee,
        additionalDetails: row.additional_details,
      },
      indicators,
    });
  });

  router.patch('/history/:historyId/bookmark', requireAuth, (req: AuthenticatedRequest, res) => {
    const historyId = Number(req.params.historyId);
    const row = db.prepare('SELECT id, user_id, is_bookmarked FROM analysis_history WHERE id = ?').get(historyId) as
      | { id: number; user_id: number; is_bookmarked: number }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'History item not found.' });
      return;
    }
    if (row.user_id !== req.user!.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const nextVal = row.is_bookmarked === 1 ? 0 : 1;
    db.prepare('UPDATE analysis_history SET is_bookmarked = ? WHERE id = ?').run(nextVal, historyId);
    res.json({ isBookmarked: nextVal === 1 });
  });

  router.delete('/history/:historyId', requireAuth, (req: AuthenticatedRequest, res) => {
    const historyId = Number(req.params.historyId);
    const row = db
      .prepare('SELECT id, user_id, submission_id FROM analysis_history WHERE id = ?')
      .get(historyId) as { id: number; user_id: number; submission_id: number } | undefined;

    if (!row) {
      res.status(404).json({ error: 'History item not found.' });
      return;
    }
    if (row.user_id !== req.user!.id && req.user!.role !== 'ROLE_ADMIN') {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    db.prepare('DELETE FROM job_submissions WHERE id = ?').run(row.submission_id);
    res.json({ message: 'Analysis removed from history.' });
  });

  router.get('/analyses/:resultId/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const resultId = Number(req.params.resultId);
      const row = db
        .prepare(
          `SELECT r.*, s.*, h.user_id as owner_id
           FROM detection_results r
           JOIN job_submissions s ON r.submission_id = s.id
           JOIN analysis_history h ON h.result_id = r.id
           WHERE r.id = ?`
        )
        .get(resultId) as Record<string, unknown> | undefined;

      if (!row) {
        res.status(404).json({ error: 'Analysis report not found.' });
        return;
      }
      if (row.owner_id !== req.user!.id && req.user!.role !== 'ROLE_ADMIN') {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      const indicators = db
        .prepare('SELECT * FROM detection_indicators WHERE result_id = ? ORDER BY score_contribution DESC')
        .all(resultId) as Array<{
        rule_code: string;
        indicator_title: string;
        category: string;
        severity: string;
        score_contribution: number;
        explanation: string;
        matched_evidence: string;
      }>;

      const pdfBuffer = await generateAnalysisPdfBuffer({
        resultId,
        analyzedAt: String(row.analyzed_at),
        jobTitle: String(row.job_title),
        companyName: String(row.company_name),
        recruiterName: String(row.recruiter_name || ''),
        recruiterEmail: String(row.recruiter_email || ''),
        contactNumber: String(row.contact_number || ''),
        salaryOffered: String(row.salary_offered || ''),
        applicationUrl: String(row.application_url || ''),
        jobLocation: String(row.job_location || ''),
        communicationChannel: String(row.communication_channel || ''),
        registrationFee: Number(row.registration_fee || 0),
        riskScore: Number(row.risk_score),
        riskClassification: String(row.risk_classification),
        summary: String(row.summary),
        indicators: indicators.map((i) => ({
          ruleCode: i.rule_code,
          indicatorTitle: i.indicator_title,
          category: i.category,
          severity: i.severity,
          scoreContribution: i.score_contribution,
          explanation: i.explanation,
          matchedEvidence: i.matched_evidence,
        })),
        missingInfo: JSON.parse(String(row.missing_info_json || '[]')),
        recommendations: JSON.parse(String(row.recommendations_json || '[]')),
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="scam-risk-report-${resultId}.pdf"`);
      res.send(pdfBuffer);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to generate PDF report.' });
    }
  });

  // ---------------- USER DASHBOARD ----------------

  router.get('/dashboard/user', requireAuth, (req: AuthenticatedRequest, res) => {
    const uid = req.user!.id;
    const summary = db
      .prepare(
        `SELECT
          COUNT(*) as totalAnalyzed,
          SUM(CASE WHEN r.risk_classification = 'LOW_RISK' THEN 1 ELSE 0 END) as lowRiskCount,
          SUM(CASE WHEN r.risk_classification = 'MEDIUM_RISK' THEN 1 ELSE 0 END) as mediumRiskCount,
          SUM(CASE WHEN r.risk_classification = 'HIGH_RISK' THEN 1 ELSE 0 END) as highRiskCount,
          SUM(CASE WHEN h.is_bookmarked = 1 THEN 1 ELSE 0 END) as bookmarkedCount
        FROM analysis_history h
        JOIN detection_results r ON h.result_id = r.id
        WHERE h.user_id = ?`
      )
      .get(uid) as Record<string, number>;

    const reportStats = db
      .prepare('SELECT COUNT(*) as totalReports FROM user_reports WHERE user_id = ?')
      .get(uid) as { totalReports: number };

    const recentAnalyses = db
      .prepare(
        `SELECT h.id as history_id, h.is_bookmarked, s.job_title, s.company_name, r.id as result_id, r.risk_score, r.risk_classification, r.analyzed_at
         FROM analysis_history h
         JOIN job_submissions s ON h.submission_id = s.id
         JOIN detection_results r ON h.result_id = r.id
         WHERE h.user_id = ?
         ORDER BY r.analyzed_at DESC
         LIMIT 6`
      )
      .all(uid);

    const topIndicators = db
      .prepare(
        `SELECT di.indicator_title as name, COUNT(*) as value
         FROM detection_indicators di
         JOIN analysis_history h ON h.result_id = di.result_id
         WHERE h.user_id = ?
         GROUP BY di.indicator_title
         ORDER BY value DESC
         LIMIT 5`
      )
      .all(uid);

    const globalTopIndicators = db
      .prepare(
        `SELECT indicator_title as name, COUNT(*) as value
         FROM detection_indicators
         GROUP BY indicator_title
         ORDER BY value DESC
         LIMIT 5`
      )
      .all();

    res.json({
      totalAnalyzed: summary.totalAnalyzed || 0,
      lowRiskCount: summary.lowRiskCount || 0,
      mediumRiskCount: summary.mediumRiskCount || 0,
      highRiskCount: summary.highRiskCount || 0,
      bookmarkedCount: summary.bookmarkedCount || 0,
      totalReports: reportStats.totalReports || 0,
      recentAnalyses,
      topIndicators: topIndicators.length > 0 ? topIndicators : globalTopIndicators,
    });
  });

  // ---------------- USER REPORTS & FILE UPLOAD ----------------

  router.post('/reports', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('evidence')(req, res, (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || 'Invalid file upload.' });
        return;
      }

      try {
        const body = req.body || {};
        const jobTitle = String(body.jobTitle || '').trim();
        const companyName = String(body.companyName || '').trim();
        const recruiterName = String(body.recruiterName || '').trim();
        const recruiterEmail = String(body.recruiterEmail || '').trim();
        const applicationUrl = String(body.applicationUrl || '').trim();
        const description = String(body.description || '').trim();

        if (jobTitle.length < 2 || companyName.length < 2 || description.length < 20) {
          if (req.file) fs.unlink(req.file.path, () => {});
          res.status(400).json({ error: 'Job title, company name, and a detailed description (>= 20 chars) are required.' });
          return;
        }
        if (recruiterEmail && !isValidEmail(recruiterEmail)) {
          if (req.file) fs.unlink(req.file.path, () => {});
          res.status(400).json({ error: 'Invalid recruiter email format.' });
          return;
        }
        if (applicationUrl && !isSafeHttpUrl(applicationUrl)) {
          if (req.file) fs.unlink(req.file.path, () => {});
          res.status(400).json({ error: 'Invalid application URL scheme.' });
          return;
        }

        const dupKey = `${req.user!.id}|${companyName.toLowerCase()}|${jobTitle.toLowerCase()}|${recruiterEmail.toLowerCase()}`;
        const duplicateHash = crypto.createHash('sha256').update(dupKey).digest('hex');

        const existingDup = db
          .prepare(
            "SELECT id FROM user_reports WHERE duplicate_hash = ? AND created_at >= datetime('now', '-1 day')"
          )
          .get(duplicateHash);

        if (existingDup) {
          if (req.file) fs.unlink(req.file.path, () => {});
          res.status(409).json({
            error: 'A similar report for this job posting was already submitted by your account in the last 24 hours.',
          });
          return;
        }

        const tx = db.transaction(() => {
          const info = db
            .prepare(
              `INSERT INTO user_reports
               (user_id, job_title, company_name, recruiter_name, recruiter_email, application_url, description, evidence_filename, evidence_original_name, evidence_mime, status, duplicate_hash)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`
            )
            .run(
              req.user!.id,
              jobTitle,
              companyName,
              recruiterName,
              recruiterEmail,
              applicationUrl,
              description,
              req.file ? req.file.filename : '',
              req.file ? req.file.originalname : '',
              req.file ? req.file.mimetype : '',
              duplicateHash
            );

          // Increment company report count without prematurely marking as FLAGGED from a single unverified report
          const existingCompany = db
            .prepare('SELECT id, verification_status, reported_count FROM companies WHERE lower(name) = lower(?)')
            .get(companyName) as { id: number; verification_status: string; reported_count: number } | undefined;

          if (existingCompany) {
            const nextCount = existingCompany.reported_count + 1;
            const nextStatus =
              existingCompany.verification_status === 'UNVERIFIED' && nextCount >= 2
                ? 'UNDER_REVIEW'
                : existingCompany.verification_status;
            db.prepare("UPDATE companies SET reported_count = ?, verification_status = ?, updated_at = datetime('now') WHERE id = ?").run(
              nextCount,
              nextStatus,
              existingCompany.id
            );
          } else {
            db.prepare(
              "INSERT INTO companies (name, industry, verification_status, reported_count, notes) VALUES (?, 'Reported by User', 'UNVERIFIED', 1, 'Pending administrator review; unverified single user report.')"
            ).run(companyName);
          }

          return Number(info.lastInsertRowid);
        });

        const reportId = tx();
        res.status(201).json({ id: reportId, status: 'PENDING', message: 'Report submitted for administrator review.' });
      } catch (err) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(500).json({ error: (err as Error).message || 'Failed to submit report.' });
      }
    });
  });

  router.get('/reports/my', requireAuth, (req: AuthenticatedRequest, res) => {
    const reports = db
      .prepare('SELECT * FROM user_reports WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    res.json({ reports });
  });

  router.get('/reports/:id/evidence', requireAuth, (req: AuthenticatedRequest, res) => {
    const reportId = Number(req.params.id);
    const report = db.prepare('SELECT * FROM user_reports WHERE id = ?').get(reportId) as
      | { user_id: number; evidence_filename: string; evidence_original_name: string; evidence_mime: string }
      | undefined;

    if (!report || !report.evidence_filename) {
      res.status(404).json({ error: 'Evidence file not found.' });
      return;
    }
    if (report.user_id !== req.user!.id && req.user!.role !== 'ROLE_ADMIN') {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOADS_DIR, path.basename(report.evidence_filename));
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Uploaded evidence file is unavailable.' });
      return;
    }

    res.setHeader('Content-Type', report.evidence_mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${report.evidence_original_name.replace(/"/g, '')}"`);
    res.sendFile(resolvedPath);
  });

  // ---------------- NOTIFICATIONS & FEEDBACK ----------------

  router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const items = db
      .prepare(
        'SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 30'
      )
      .all(req.user!.id);
    res.json({ notifications: items });
  });

  router.patch('/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const item = db.prepare('SELECT id, user_id FROM notifications WHERE id = ?').get(id) as
      | { id: number; user_id: number | null }
      | undefined;
    if (!item) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (item.user_id !== null && item.user_id !== req.user!.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ isRead: true });
  });

  router.post('/feedback', requireAuth, (req: AuthenticatedRequest, res) => {
    const { rating, category, message } = req.body || {};
    const numRating = Number(rating);
    if (Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    if (!message || String(message).trim().length < 5) {
      res.status(400).json({ error: 'Please include feedback message (>= 5 characters).' });
      return;
    }
    const info = db
      .prepare('INSERT INTO feedback (user_id, rating, category, message) VALUES (?, ?, ?, ?)')
      .run(req.user!.id, numRating, String(category || 'General'), String(message).trim());
    res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Feedback submitted.' });
  });

  router.get('/feedback/my', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM feedback WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    res.json({ feedback: rows });
  });

  // ---------------- ADMIN ANALYTICS & MANAGEMENT ----------------

  router.get('/admin/analytics', requireAdmin, (_req, res) => {
    const userCount = db
      .prepare("SELECT COUNT(*) as count FROM users WHERE password_hash != '!LOCKED_ARCHIVE!'")
      .get() as { count: number };

    const analysisStats = db
      .prepare(
        `SELECT
          COUNT(*) as totalAnalyses,
          SUM(CASE WHEN risk_classification = 'LOW_RISK' THEN 1 ELSE 0 END) as lowRiskCount,
          SUM(CASE WHEN risk_classification = 'MEDIUM_RISK' THEN 1 ELSE 0 END) as mediumRiskCount,
          SUM(CASE WHEN risk_classification = 'HIGH_RISK' THEN 1 ELSE 0 END) as highRiskCount,
          ROUND(AVG(risk_score), 1) as avgRiskScore
         FROM detection_results`
      )
      .get() as Record<string, number>;

    const reportStats = db
      .prepare(
        `SELECT
          COUNT(*) as totalReports,
          SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pendingReports,
          SUM(CASE WHEN status = 'VERIFIED_SCAM' THEN 1 ELSE 0 END) as verifiedScams
         FROM user_reports`
      )
      .get() as Record<string, number>;

    const topIndicators = db
      .prepare(
        `SELECT indicator_title as name, severity, COUNT(*) as count
         FROM detection_indicators
         GROUP BY indicator_title, severity
         ORDER BY count DESC
         LIMIT 7`
      )
      .all();

    const monthlyActivity = db
      .prepare(
        `SELECT strftime('%Y-%m', analyzed_at) as month,
                COUNT(*) as total,
                SUM(CASE WHEN risk_classification = 'HIGH_RISK' THEN 1 ELSE 0 END) as highRisk,
                SUM(CASE WHEN risk_classification = 'MEDIUM_RISK' THEN 1 ELSE 0 END) as mediumRisk,
                SUM(CASE WHEN risk_classification = 'LOW_RISK' THEN 1 ELSE 0 END) as lowRisk
         FROM detection_results
         GROUP BY month
         ORDER BY month ASC`
      )
      .all();

    res.json({
      totalUsers: userCount.count || 0,
      totalAnalyses: analysisStats.totalAnalyses || 0,
      lowRiskCount: analysisStats.lowRiskCount || 0,
      mediumRiskCount: analysisStats.mediumRiskCount || 0,
      highRiskCount: analysisStats.highRiskCount || 0,
      avgRiskScore: analysisStats.avgRiskScore || 0,
      totalReports: reportStats.totalReports || 0,
      pendingReports: reportStats.pendingReports || 0,
      verifiedScams: reportStats.verifiedScams || 0,
      topIndicators,
      monthlyActivity,
    });
  });

  router.get('/admin/users', requireAdmin, (_req, res) => {
    const users = db
      .prepare(
        `SELECT u.id, u.full_name, u.email, u.phone, u.institution_or_org, u.is_active, u.created_at, r.name as role_name,
                (SELECT COUNT(*) FROM analysis_history h WHERE h.user_id = u.id) as analysis_count,
                (SELECT COUNT(*) FROM user_reports ur WHERE ur.user_id = u.id) as report_count
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.password_hash != '!LOCKED_ARCHIVE!'
         ORDER BY u.created_at DESC`
      )
      .all();
    res.json({ users });
  });

  router.patch('/admin/users/:id/status', requireAdmin, (req: AuthenticatedRequest, res) => {
    const targetId = Number(req.params.id);
    if (targetId === req.user!.id) {
      res.status(400).json({ error: 'Administrators cannot deactivate their own active session.' });
      return;
    }
    const { isActive } = req.body || {};
    const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, targetId);
    res.json({ isActive: Boolean(isActive) });
  });

  router.get('/admin/reports', requireAdmin, (_req, res) => {
    const reports = db
      .prepare(
        `SELECT ur.*, u.full_name as reporter_name, u.email as reporter_email
         FROM user_reports ur
         JOIN users u ON ur.user_id = u.id
         ORDER BY CASE ur.status WHEN 'PENDING' THEN 0 WHEN 'UNDER_REVIEW' THEN 1 ELSE 2 END, ur.created_at DESC`
      )
      .all();
    res.json({ reports });
  });

  router.patch('/admin/reports/:id', requireAdmin, (req, res) => {
    const reportId = Number(req.params.id);
    const { status, adminNotes } = req.body || {};
    if (!['PENDING', 'UNDER_REVIEW', 'VERIFIED_SCAM', 'DISMISSED'].includes(String(status))) {
      res.status(400).json({ error: 'Invalid report status.' });
      return;
    }

    const report = db.prepare('SELECT * FROM user_reports WHERE id = ?').get(reportId) as
      | { id: number; user_id: number; job_title: string; company_name: string; recruiter_name: string; recruiter_email: string }
      | undefined;

    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare("UPDATE user_reports SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?").run(
        status,
        String(adminNotes || '').trim(),
        reportId
      );

      if (status === 'VERIFIED_SCAM') {
        db.prepare(
          "UPDATE companies SET verification_status = 'FLAGGED', updated_at = datetime('now') WHERE lower(name) = lower(?)"
        ).run(report.company_name);

        if (report.recruiter_email) {
          const rec = db
            .prepare('SELECT id FROM recruiters WHERE lower(email) = lower(?)')
            .get(report.recruiter_email) as { id: number } | undefined;
          if (rec) {
            db.prepare("UPDATE recruiters SET verification_status = 'FLAGGED', report_count = report_count + 1 WHERE id = ?").run(
              rec.id
            );
          } else {
            const comp = db
              .prepare('SELECT id FROM companies WHERE lower(name) = lower(?)')
              .get(report.company_name) as { id: number } | undefined;
            db.prepare(
              "INSERT INTO recruiters (name, email, company_id, verification_status, report_count, notes) VALUES (?, ?, ?, 'FLAGGED', 1, 'Flagged via verified user report')"
            ).run(report.recruiter_name || 'Reported Recruiter', report.recruiter_email, comp?.id || null);
          }
        }
      }

      db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)').run(
        report.user_id,
        `Report #${reportId} Status Updated: ${String(status).replace(/_/g, ' ')}`,
        `Your report regarding "${report.job_title}" at ${report.company_name} has been updated to ${status}.${adminNotes ? ` Note: ${adminNotes}` : ''}`,
        'REPORT_UPDATE'
      );
    });

    tx();
    res.json({ message: 'Report updated and submitter notified.' });
  });

  router.post('/admin/companies', requireAdmin, (req, res) => {
    const { name, domain, website, industry, verificationStatus, notes } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      res.status(400).json({ error: 'Company name is required.' });
      return;
    }
    const status = ['VERIFIED', 'UNVERIFIED', 'UNDER_REVIEW', 'FLAGGED'].includes(String(verificationStatus))
      ? String(verificationStatus)
      : 'UNVERIFIED';
    if (website && !isSafeHttpUrl(String(website))) {
      res.status(400).json({ error: 'Invalid website URL.' });
      return;
    }

    try {
      const info = db
        .prepare(
          'INSERT INTO companies (name, domain, website, industry, verification_status, notes) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(
          String(name).trim(),
          String(domain || '').trim().toLowerCase(),
          String(website || '').trim(),
          String(industry || '').trim(),
          status,
          String(notes || '').trim()
        );
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'A company with that name already exists.' });
    }
  });

  router.put('/admin/companies/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { domain, website, industry, verificationStatus, notes } = req.body || {};
    if (!['VERIFIED', 'UNVERIFIED', 'UNDER_REVIEW', 'FLAGGED'].includes(String(verificationStatus))) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }
    if (website && !isSafeHttpUrl(String(website))) {
      res.status(400).json({ error: 'Invalid website URL.' });
      return;
    }
    db.prepare(
      "UPDATE companies SET domain = ?, website = ?, industry = ?, verification_status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(
      String(domain || '').trim().toLowerCase(),
      String(website || '').trim(),
      String(industry || '').trim(),
      verificationStatus,
      String(notes || '').trim(),
      id
    );
    res.json({ message: 'Company record updated.' });
  });

  router.get('/admin/rules', requireAdmin, (_req, res) => {
    const rules = db.prepare('SELECT * FROM detection_rules ORDER BY weight DESC, id ASC').all();
    res.json({ rules });
  });

  router.post('/admin/rules', requireAdmin, (req, res) => {
    const { ruleCode, title, category, description, keywords, weight, severity } = req.body || {};
    if (!ruleCode || !title || !description) {
      res.status(400).json({ error: 'Rule code, title, and description are required.' });
      return;
    }
    const numWeight = Number(weight);
    if (Number.isNaN(numWeight) || numWeight < 1 || numWeight > 50) {
      res.status(400).json({ error: 'Weight must be between 1 and 50.' });
      return;
    }
    if (!['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(String(severity))) {
      res.status(400).json({ error: 'Invalid severity level.' });
      return;
    }
    const kwList = Array.isArray(keywords)
      ? keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
      : String(keywords || '')
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean);

    try {
      const info = db
        .prepare(
          'INSERT INTO detection_rules (rule_code, title, category, description, keywords_json, weight, severity, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
        )
        .run(
          String(ruleCode).trim().toUpperCase(),
          String(title).trim(),
          String(category || 'Custom Rule').trim(),
          String(description).trim(),
          JSON.stringify(kwList),
          numWeight,
          severity
        );
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Rule code already exists.' });
    }
  });

  router.put('/admin/rules/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { title, category, description, keywords, weight, severity, isActive } = req.body || {};
    const numWeight = Number(weight);
    if (Number.isNaN(numWeight) || numWeight < 1 || numWeight > 50) {
      res.status(400).json({ error: 'Weight must be between 1 and 50.' });
      return;
    }
    const kwList = Array.isArray(keywords)
      ? keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
      : String(keywords || '')
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean);

    db.prepare(
      "UPDATE detection_rules SET title = ?, category = ?, description = ?, keywords_json = ?, weight = ?, severity = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(
      String(title).trim(),
      String(category).trim(),
      String(description).trim(),
      JSON.stringify(kwList),
      numWeight,
      severity,
      isActive ? 1 : 0,
      id
    );
    res.json({ message: 'Detection rule updated.' });
  });

  router.delete('/admin/rules/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM detection_rules WHERE id = ?').run(id);
    res.json({ message: 'Detection rule deleted.' });
  });

  router.get('/admin/feedback', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT f.*, u.full_name, u.email
         FROM feedback f JOIN users u ON f.user_id = u.id
         ORDER BY f.created_at DESC`
      )
      .all();
    res.json({ feedback: rows });
  });

  router.patch('/admin/feedback/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { adminResponse } = req.body || {};
    db.prepare('UPDATE feedback SET admin_response = ? WHERE id = ?').run(String(adminResponse || '').trim(), id);
    res.json({ message: 'Response saved.' });
  });

  router.post('/admin/announcements', requireAdmin, (req, res) => {
    const { title, message } = req.body || {};
    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    db.prepare("INSERT INTO notifications (user_id, title, message, type) VALUES (NULL, ?, ?, 'SAFETY_ALERT')").run(
      String(title).trim(),
      String(message).trim()
    );
    res.status(201).json({ message: 'Safety announcement published.' });
  });

  // ---------------- JAVA SPRING BOOT ZIP EXPORT ----------------

  router.get('/download-project-zip', async (_req, res) => {
    try {
      const javaDir = path.resolve(process.cwd(), 'java-springboot-project');
      if (!fs.existsSync(javaDir)) {
        res.status(404).json({ error: 'Java Spring Boot source bundle not found.' });
        return;
      }

      const zip = new JSZip();
      const addFolderToZip = (currentDir: string, zipFolder: JSZip) => {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(currentDir, entry.name);
          if (entry.isDirectory()) {
            const sub = zipFolder.folder(entry.name);
            if (sub) addFolderToZip(fullPath, sub);
          } else {
            const content = fs.readFileSync(fullPath);
            zipFolder.file(entry.name, content);
          }
        }
      };

      const rootFolder = zip.folder('fake-job-scam-detection-portal');
      if (rootFolder) {
        addFolderToZip(javaDir, rootFolder);
      }

      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="FakeJobScamDetectionPortal-JavaSpringBoot.zip"');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to package ZIP archive.' });
    }
  });

  return router;
}
