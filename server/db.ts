import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'scam_portal.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      phone TEXT DEFAULT '',
      institution_or_org TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (role_id) REFERENCES roles(id)
    );

    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      domain TEXT DEFAULT '',
      website TEXT DEFAULT '',
      industry TEXT DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (verification_status IN ('VERIFIED', 'UNVERIFIED', 'UNDER_REVIEW', 'FLAGGED')),
      reported_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recruiters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      company_id INTEGER,
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (verification_status IN ('VERIFIED', 'UNVERIFIED', 'UNDER_REVIEW', 'FLAGGED')),
      report_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS detection_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      keywords_json TEXT NOT NULL DEFAULT '[]',
      weight INTEGER NOT NULL CHECK (weight >= 1 AND weight <= 50),
      severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      job_title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      recruiter_name TEXT DEFAULT '',
      recruiter_email TEXT DEFAULT '',
      contact_number TEXT DEFAULT '',
      job_description TEXT NOT NULL,
      salary_offered TEXT DEFAULT '',
      application_url TEXT DEFAULT '',
      job_location TEXT DEFAULT '',
      communication_channel TEXT DEFAULT '',
      registration_fee REAL NOT NULL DEFAULT 0,
      additional_details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS detection_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submission_id INTEGER NOT NULL UNIQUE,
      risk_score INTEGER NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
      risk_classification TEXT NOT NULL CHECK (risk_classification IN ('LOW_RISK', 'MEDIUM_RISK', 'HIGH_RISK')),
      summary TEXT NOT NULL,
      missing_info_json TEXT NOT NULL DEFAULT '[]',
      recommendations_json TEXT NOT NULL DEFAULT '[]',
      analyzed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (submission_id) REFERENCES job_submissions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS detection_indicators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      result_id INTEGER NOT NULL,
      rule_code TEXT NOT NULL,
      indicator_title TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL,
      score_contribution INTEGER NOT NULL,
      explanation TEXT NOT NULL,
      matched_evidence TEXT DEFAULT '',
      FOREIGN KEY (result_id) REFERENCES detection_results(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS analysis_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      submission_id INTEGER NOT NULL,
      result_id INTEGER NOT NULL,
      is_bookmarked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (submission_id) REFERENCES job_submissions(id) ON DELETE CASCADE,
      FOREIGN KEY (result_id) REFERENCES detection_results(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      job_title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      recruiter_name TEXT DEFAULT '',
      recruiter_email TEXT DEFAULT '',
      application_url TEXT DEFAULT '',
      description TEXT NOT NULL,
      evidence_filename TEXT DEFAULT '',
      evidence_original_name TEXT DEFAULT '',
      evidence_mime TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'UNDER_REVIEW', 'VERIFIED_SCAM', 'DISMISSED')),
      admin_notes TEXT DEFAULT '',
      duplicate_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'INFO'
        CHECK (type IN ('INFO', 'REPORT_UPDATE', 'SAFETY_ALERT')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      admin_response TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const roleCount = db.prepare('SELECT COUNT(*) as c FROM roles').get() as { c: number };
  if (roleCount.c === 0) {
    const insertRole = db.prepare('INSERT INTO roles (name, description) VALUES (?, ?)');
    insertRole.run('ROLE_USER', 'Standard student or job seeker account');
    insertRole.run('ROLE_ADMIN', 'Portal administrator with moderation and rule management access');
  }

  const ruleCount = db.prepare('SELECT COUNT(*) as c FROM detection_rules').get() as { c: number };
  if (ruleCount.c === 0) {
    const insertRule = db.prepare(`
      INSERT INTO detection_rules (rule_code, title, category, description, keywords_json, weight, severity, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const rules = [
      [
        'RULE_UPFRONT_FEE',
        'Upfront Registration or Processing Fee Requested',
        'Financial Exploitation',
        'Legitimate employers do not charge candidates registration fees, laptop security deposits, or document processing payments.',
        JSON.stringify(['registration fee', 'processing fee', 'security deposit', 'training fee', 'refundable deposit', 'pay upfront', 'joining fee', 'kit fee', 'paytm', 'upi transfer']),
        28,
        'CRITICAL',
      ],
      [
        'RULE_SENSITIVE_DATA',
        'Request for OTP, Bank PIN, Password, or Sensitive Financial Info',
        'Credential & Identity Theft',
        'Requests for banking PINs, OTP verification codes, CVV numbers, or account passwords during hiring indicate credential harvesting.',
        JSON.stringify(['otp', 'bank pin', 'atm pin', 'cvv', 'password', 'netbanking', 'credit card', 'debit card', 'aadhaar otp', 'upi pin', 'share code']),
        30,
        'CRITICAL',
      ],
      [
        'RULE_UNREALISTIC_SALARY',
        'Unrealistically High Compensation for Role Scope',
        'Bait Compensation',
        'Promises of disproportionately high daily or monthly payouts for entry-level, data entry, or vague remote tasks.',
        JSON.stringify(['earn 5000 daily', 'earn $500/day', '50000 per week', 'guaranteed income', 'easy money', 'unlimited earning', 'make 2000 daily', 'part time 80000']),
        16,
        'HIGH',
      ],
      [
        'RULE_NO_INTERVIEW',
        'No Interview or Instant Selection Process',
        'Process Bypass',
        'Bypassing structured screening, technical evaluation, or formal interviews with instant offer letters is a common recruitment scam tactic.',
        JSON.stringify(['no interview', 'direct joining', 'instant offer', 'without interview', 'selected automatically', 'spot offer', 'no exam no interview', 'immediate joining letter']),
        18,
        'HIGH',
      ],
      [
        'RULE_FREE_EMAIL',
        'Free Webmail Account Used as Official Recruiter Contact',
        'Identity & Domain',
        'Using personal free webmail providers (Gmail, Yahoo, Outlook, Hotmail) while claiming to represent an established corporate hiring desk.',
        JSON.stringify(['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'rediffmail.com', 'ymail.com', 'protonmail.com']),
        14,
        'MEDIUM',
      ],
      [
        'RULE_SUSPICIOUS_DOMAIN',
        'Lookalike, Disposable, or High-Risk Email Domain',
        'Identity & Domain',
        'Recruiter email uses lookalike company subdomains, hyphenated career impersonations, or high-risk disposable TLDs.',
        JSON.stringify(['-careers', '-hr', 'recruitment-desk', '.xyz', '.top', '.click', '.tk', '.ml', '.ga', 'mailinator', 'tempmail']),
        20,
        'HIGH',
      ],
      [
        'RULE_SUSPICIOUS_LINK',
        'Shortened, Non-HTTPS, or Unofficial Application URL',
        'Link & Infrastructure',
        'Use of link shorteners, raw IP URLs, unencrypted HTTP forms, or chat group invite links instead of an official corporate careers portal.',
        JSON.stringify(['bit.ly', 'tinyurl.com', 't.co/', 'rb.gy', 'wa.me/', 'chat.whatsapp.com', 't.me/', 'http://', 'forms.gle']),
        15,
        'MEDIUM',
      ],
      [
        'RULE_URGENT_PRESSURE',
        'High-Urgency Hiring Pressure & Artificial Deadlines',
        'Social Engineering',
        'Artificially compressed deadlines designed to rush applicants into paying fees or submitting personal details without verification.',
        JSON.stringify(['urgent requirement', 'limited seats', 'offer expires today', 'apply within 1 hour', 'only 2 slots', '100% job guarantee', 'act fast', 'last chance today']),
        12,
        'MEDIUM',
      ],
      [
        'RULE_WFH_ADVANCE',
        'Work-From-Home Offer Requiring Advance Equipment or Onboarding Fee',
        'Financial Exploitation',
        'Remote data-entry, typing, or package-forwarding roles requiring upfront software, ID card, or hardware deposits.',
        JSON.stringify(['work from home', 'data entry', 'typing job', 'laptop deposit', 'id card charge', 'courier charge', 'onboarding payment']),
        20,
        'HIGH',
      ],
      [
        'RULE_POOR_STRUCTURE',
        'Vague, Misleading, or Poorly Structured Job Description',
        'Content Quality',
        'Descriptions lacking concrete technical responsibilities, heavy use of ALL CAPS, or excessive punctuation spikes.',
        JSON.stringify(['no experience needed earn', 'just copy paste', 'simple mobile work', 'whatsapp me now', 'dm for salary']),
        10,
        'LOW',
      ],
      [
        'RULE_IDENTITY_MISMATCH',
        'Inconsistent Recruiter, Company, or Channel Information',
        'Cross-Field Consistency',
        'Discrepancy between claimed employer name, recruiter email domain, application URL host, or informal chat-only channels.',
        JSON.stringify(['telegram', 'whatsapp', 'signal']),
        16,
        'HIGH',
      ],
      [
        'RULE_FAKE_COMPANY_DB',
        'Flagged Company or Suspicious Recruiter Registry Match',
        'Threat Intelligence',
        'Submitted company or recruiter matches verified scam reports or flagged entities in the portal registry.',
        JSON.stringify([]),
        25,
        'CRITICAL',
      ],
    ];
    for (const r of rules) {
      insertRule.run(...r);
    }
  }

  const companyCount = db.prepare('SELECT COUNT(*) as c FROM companies').get() as { c: number };
  if (companyCount.c === 0) {
    const insertCompany = db.prepare(`
      INSERT INTO companies (name, domain, website, industry, verification_status, reported_count, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const companies = [
      ['Infosys Limited', 'infosys.com', 'https://www.infosys.com', 'IT Services & Consulting', 'VERIFIED', 0, 'Official hiring occurs strictly via infosys.com careers portal with zero candidate fees.'],
      ['Tata Consultancy Services', 'tcs.com', 'https://www.tcs.com', 'Information Technology', 'VERIFIED', 0, 'Official recruitment uses NextStep portal and @tcs.com addresses only.'],
      ['Stripe', 'stripe.com', 'https://stripe.com/jobs', 'Financial Infrastructure', 'VERIFIED', 0, 'Verified employer domain; multi-stage technical interviews required.'],
      ['Microsoft Corporation', 'microsoft.com', 'https://careers.microsoft.com', 'Enterprise Software', 'VERIFIED', 0, 'Official careers portal verified; never requests fees or WhatsApp-only onboarding.'],
      ['Apex Global Remote Solutions', 'apex-global-careers.xyz', 'http://apex-global-careers.xyz', 'Staffing / Data Entry', 'FLAGGED', 14, 'Multiple verified reports of Rs. 2,500 registration fees collected before fake onboarding.'],
      ['QuickHire Staffing Hub', 'quickhire-hr-desk.top', 'http://quickhire-hr-desk.top', 'Recruitment Agency', 'FLAGGED', 9, 'Confirmed pattern of instant selection emails via Gmail demanding laptop security deposits.'],
      ['SwiftData Entry International', 'swiftdata-jobs.click', '', 'Remote Operations', 'UNDER_REVIEW', 4, 'Under administrator investigation following student reports of upfront ID-card fees.'],
      ['NovaFinTech Careers', 'novafintech-hr.com', 'https://novafintech-hr.com', 'FinTech', 'UNDER_REVIEW', 3, 'Reported for Telegram-only interviews and requests for KYC OTP codes.'],
    ];
    for (const c of companies) {
      insertCompany.run(...c);
    }
  }

  const recruiterCount = db.prepare('SELECT COUNT(*) as c FROM recruiters').get() as { c: number };
  if (recruiterCount.c === 0) {
    const getCompanyId = (name: string) => {
      const row = db.prepare('SELECT id FROM companies WHERE name = ?').get(name) as { id: number } | undefined;
      return row ? row.id : null;
    };
    const insertRecruiter = db.prepare(`
      INSERT INTO recruiters (name, email, phone, company_id, verification_status, report_count, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertRecruiter.run('Ananya Sharma', 'campus.talent@infosys.com', '+91-80-28520261', getCompanyId('Infosys Limited'), 'VERIFIED', 0, 'Verified campus recruitment desk.');
    insertRecruiter.run('Rajesh Kulkarni', 'hr.careers@tcs.com', '+91-22-67789595', getCompanyId('Tata Consultancy Services'), 'VERIFIED', 0, 'Official university hiring contact.');
    insertRecruiter.run('Vikram Malhotra (Impersonator)', 'tcs.direct.hiring2026@gmail.com', '+91-9820011223', getCompanyId('QuickHire Staffing Hub'), 'FLAGGED', 7, 'Uses free Gmail address while claiming corporate affiliation and requesting processing fees.');
    insertRecruiter.run('Elena Vance', 'hiring@apex-global-careers.xyz', '+1-555-0194', getCompanyId('Apex Global Remote Solutions'), 'FLAGGED', 11, 'Associated with Bit.ly links and upfront registration charges.');
    insertRecruiter.run('Karan Verma', 'onboarding@novafintech-hr.com', '+91-9911002233', getCompanyId('NovaFinTech Careers'), 'UNDER_REVIEW', 3, 'Flagged for requesting Telegram screening and bank OTP confirmation.');
  }

  // Archive user (non-loginable) to anchor baseline analytics & history trends
  let archiveUser = db.prepare('SELECT id FROM users WHERE email = ?').get('archive@verijob.internal') as { id: number } | undefined;
  if (!archiveUser) {
    const userRole = db.prepare("SELECT id FROM roles WHERE name = 'ROLE_USER'").get() as { id: number };
    const info = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role_id, institution_or_org, is_active)
      VALUES (?, ?, ?, ?, ?, 0)
    `).run('Threat Intelligence Archive', 'archive@verijob.internal', '!LOCKED_ARCHIVE!', userRole.id, 'System Baseline');
    archiveUser = { id: Number(info.lastInsertRowid) };

    // Seed 6 realistic baseline analyses across past months for meaningful initial charts
    const samples = [
      {
        title: 'Graduate Software Engineer',
        company: 'Infosys Limited',
        recruiterName: 'Ananya Sharma',
        recruiterEmail: 'campus.talent@infosys.com',
        phone: '+91-80-28520261',
        desc: 'Join our enterprise engineering team. Responsibilities include Java Spring Boot API development, relational database modeling, unit testing, and code reviews across agile sprints. Selection involves online technical assessment followed by two interview rounds.',
        salary: 'INR 6,50,000 per annum',
        url: 'https://www.infosys.com/careers',
        location: 'Bengaluru, India',
        channel: 'Official Corporate Portal',
        fee: 0,
        extra: 'Campus placement drive verified with training & placement cell.',
        score: 4,
        classification: 'LOW_RISK',
        dateOffset: '-45 days',
        indicators: [] as Array<[string, string, string, string, number, string, string]>,
      },
      {
        title: 'Remote Data Entry Specialist (Urgent)',
        company: 'Apex Global Remote Solutions',
        recruiterName: 'Elena Vance',
        recruiterEmail: 'hiring@apex-global-careers.xyz',
        phone: '+1-555-0194',
        desc: 'URGENT REQUIREMENT!! Work from home typing job. Earn 5000 daily with NO INTERVIEW and direct joining! Pay refundable security deposit of Rs. 2500 for laptop and ID card charge. Apply within 1 hour on WhatsApp.',
        salary: 'INR 1,50,000 per month',
        url: 'http://bit.ly/apex-job-apply',
        location: 'Remote',
        channel: 'WhatsApp',
        fee: 2500,
        extra: 'Asked for UPI transfer before sending offer letter.',
        score: 94,
        classification: 'HIGH_RISK',
        dateOffset: '-30 days',
        indicators: [
          ['RULE_UPFRONT_FEE', 'Upfront Registration or Processing Fee Requested', 'Financial Exploitation', 'CRITICAL', 28, 'A registration or processing fee of 2500 was specified.', 'Registration fee: 2500'],
          ['RULE_NO_INTERVIEW', 'No Interview or Instant Selection Process', 'Process Bypass', 'HIGH', 18, 'Posting promises direct selection without formal interviews.', 'no interview, direct joining'],
          ['RULE_SUSPICIOUS_DOMAIN', 'Lookalike, Disposable, or High-Risk Email Domain', 'Identity & Domain', 'HIGH', 20, 'Recruiter email uses high-risk .xyz domain.', 'apex-global-careers.xyz'],
          ['RULE_FAKE_COMPANY_DB', 'Flagged Company or Suspicious Recruiter Registry Match', 'Threat Intelligence', 'CRITICAL', 25, 'Company is flagged in portal registry with 14 reports.', 'Apex Global Remote Solutions'],
        ],
      },
      {
        title: 'Junior Backend Developer',
        company: 'NovaFinTech Careers',
        recruiterName: 'Karan Verma',
        recruiterEmail: 'hr.novafintech@gmail.com',
        phone: '+91-9911002233',
        desc: 'Hiring Java developers immediately. Interview via Telegram chat only. Please confirm Aadhaar OTP and bank verification before onboarding.',
        salary: 'INR 14,00,000 per annum',
        url: 'https://forms.gle/novafintech2026',
        location: 'Remote / Hybrid',
        channel: 'Telegram',
        fee: 0,
        extra: 'Requested OTP during screening.',
        score: 76,
        classification: 'HIGH_RISK',
        dateOffset: '-18 days',
        indicators: [
          ['RULE_SENSITIVE_DATA', 'Request for OTP, Bank PIN, Password, or Sensitive Financial Info', 'Credential & Identity Theft', 'CRITICAL', 30, 'Detected request for OTP verification during hiring.', 'otp'],
          ['RULE_FREE_EMAIL', 'Free Webmail Account Used as Official Recruiter Contact', 'Identity & Domain', 'MEDIUM', 14, 'Uses free gmail.com webmail instead of corporate domain.', 'gmail.com'],
          ['RULE_IDENTITY_MISMATCH', 'Inconsistent Recruiter, Company, or Channel Information', 'Cross-Field Consistency', 'HIGH', 16, 'Informal Telegram channel used alongside non-corporate URL.', 'Telegram / forms.gle'],
        ],
      },
      {
        title: 'Campus Trainee Engineer',
        company: 'Tata Consultancy Services',
        recruiterName: 'Rajesh Kulkarni',
        recruiterEmail: 'hr.careers@tcs.com',
        phone: '+91-22-67789595',
        desc: 'Entry-level graduate engineer role focused on cloud migration, Java microservices, and SQL optimization. Multi-stage aptitude and technical interviews.',
        salary: 'INR 4,50,000 per annum',
        url: 'https://www.tcs.com/careers',
        location: 'Pune, India',
        channel: 'Official Corporate Portal',
        fee: 0,
        extra: '',
        score: 0,
        classification: 'LOW_RISK',
        dateOffset: '-10 days',
        indicators: [],
      },
      {
        title: 'Part-Time Social Media Coordinator',
        company: 'BrightWave Digital Studio',
        recruiterName: 'Meera Nair',
        recruiterEmail: 'brightwave.hiring@gmail.com',
        phone: '+91-9811223344',
        desc: 'Looking for a student part-time coordinator to schedule posts and track analytics. Urgent requirement this week. 2 rounds of video interviews with marketing lead.',
        salary: 'INR 18,000 per month',
        url: 'https://brightwavedigital.example.com/careers',
        location: 'Mumbai, India',
        channel: 'Email',
        fee: 0,
        extra: 'Small startup using Gmail for early outreach.',
        score: 36,
        classification: 'MEDIUM_RISK',
        dateOffset: '-5 days',
        indicators: [
          ['RULE_FREE_EMAIL', 'Free Webmail Account Used as Official Recruiter Contact', 'Identity & Domain', 'MEDIUM', 14, 'Recruiter uses gmail.com rather than company domain.', 'gmail.com'],
          ['RULE_URGENT_PRESSURE', 'High-Urgency Hiring Pressure & Artificial Deadlines', 'Social Engineering', 'MEDIUM', 12, 'Urgency phrasing detected.', 'urgent requirement'],
        ],
      },
      {
        title: 'Software Engineering Intern',
        company: 'Stripe',
        recruiterName: 'University Recruiting',
        recruiterEmail: 'university@stripe.com',
        phone: '',
        desc: '12-week summer internship working on payment APIs, distributed systems, and automated testing. Includes coding screen and system architecture interviews.',
        salary: 'USD 8,000 per month',
        url: 'https://stripe.com/jobs/university',
        location: 'Remote / Bengaluru',
        channel: 'Official Corporate Portal',
        fee: 0,
        extra: '',
        score: 0,
        classification: 'LOW_RISK',
        dateOffset: '-2 days',
        indicators: [],
      },
    ];

    const insertSub = db.prepare(`
      INSERT INTO job_submissions (user_id, job_title, company_name, recruiter_name, recruiter_email, contact_number, job_description, salary_offered, application_url, job_location, communication_channel, registration_fee, additional_details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
    `);
    const insertRes = db.prepare(`
      INSERT INTO detection_results (submission_id, risk_score, risk_classification, summary, missing_info_json, recommendations_json, analyzed_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))
    `);
    const insertInd = db.prepare(`
      INSERT INTO detection_indicators (result_id, rule_code, indicator_title, category, severity, score_contribution, explanation, matched_evidence)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertHist = db.prepare(`
      INSERT INTO analysis_history (user_id, submission_id, result_id, is_bookmarked, created_at)
      VALUES (?, ?, ?, 0, datetime('now', ?))
    `);

    for (const s of samples) {
      const subRes = insertSub.run(
        archiveUser.id,
        s.title,
        s.company,
        s.recruiterName,
        s.recruiterEmail,
        s.phone,
        s.desc,
        s.salary,
        s.url,
        s.location,
        s.channel,
        s.fee,
        s.extra,
        s.dateOffset
      );
      const subId = Number(subRes.lastInsertRowid);
      const resInfo = insertRes.run(
        subId,
        s.score,
        s.classification,
        `Risk assessment completed (${s.classification.replace('_', ' ')}). This result is an automated heuristic evaluation, not definitive legal verification.`,
        JSON.stringify(s.phone ? [] : ['Recruiter phone number was not supplied.']),
        JSON.stringify(['Verify the company domain independently via its official website.', 'Never pay registration or security fees during recruitment.']),
        s.dateOffset
      );
      const resultId = Number(resInfo.lastInsertRowid);
      for (const ind of s.indicators) {
        insertInd.run(resultId, ...ind);
      }
      insertHist.run(archiveUser.id, subId, resultId, s.dateOffset);
    }

    // Global safety announcement notification
    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type, is_read)
      VALUES (NULL, ?, ?, 'SAFETY_ALERT', 0)
    `).run(
      'Advisory: Fake Internship & Registration Fee Scams',
      'Students are advised never to pay refundable laptop deposits, training fees, or share OTPs before formal onboarding. Always verify recruiter email domains against the official company website.'
    );
  }
}

export default db;
