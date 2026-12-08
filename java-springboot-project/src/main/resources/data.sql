INSERT IGNORE INTO roles (name, description) VALUES
('ROLE_USER', 'Standard student or job seeker account'),
('ROLE_ADMIN', 'Portal administrator with moderation and rule management access');

INSERT IGNORE INTO detection_rules (rule_code, title, category, description, keywords_json, weight, severity, is_active) VALUES
('RULE_UPFRONT_FEE', 'Upfront Registration or Processing Fee Requested', 'Financial Exploitation', 'Legitimate employers do not charge registration, training, or onboarding fees.', '["registration fee","processing fee","security deposit","training fee","refundable deposit","pay upfront","joining fee","kit fee"]', 28, 'CRITICAL', TRUE),
('RULE_SENSITIVE_DATA', 'Request for OTP, Bank PIN, Password, or Sensitive Financial Info', 'Credential & Identity Theft', 'Requests for OTPs, banking PINs, CVVs, or account passwords indicate credential harvesting.', '["otp","bank pin","atm pin","cvv","password","netbanking","credit card","debit card","upi pin"]', 30, 'CRITICAL', TRUE),
('RULE_UNREALISTIC_SALARY', 'Unrealistically High Compensation for Role Scope', 'Bait Compensation', 'Promises of disproportionately high daily or weekly payouts for vague remote tasks.', '["earn 5000 daily","earn $500/day","guaranteed income","easy money","unlimited earning"]', 16, 'HIGH', TRUE),
('RULE_NO_INTERVIEW', 'No Interview or Instant Selection Process', 'Process Bypass', 'Bypassing formal interviews with instant offer letters is a common scam tactic.', '["no interview","direct joining","instant offer","without interview","spot offer"]', 18, 'HIGH', TRUE),
('RULE_FREE_EMAIL', 'Free Webmail Account Used as Official Recruiter Contact', 'Identity & Domain', 'Using personal webmail accounts while claiming to represent a formal employer.', '["gmail.com","yahoo.com","hotmail.com","outlook.com","rediffmail.com"]', 14, 'MEDIUM', TRUE),
('RULE_SUSPICIOUS_DOMAIN', 'Lookalike, Disposable, or High-Risk Email Domain', 'Identity & Domain', 'Recruiter email uses lookalike subdomains or high-risk disposable TLDs.', '["-careers","-hr","recruitment-desk",".xyz",".top",".click",".tk"]', 20, 'HIGH', TRUE),
('RULE_SUSPICIOUS_LINK', 'Shortened, Non-HTTPS, or Unofficial Application URL', 'Link & Infrastructure', 'Shortened URLs, non-HTTPS links, or informal chat invites instead of official career portals.', '["bit.ly","tinyurl.com","wa.me/","chat.whatsapp.com","t.me/","http://","forms.gle"]', 15, 'MEDIUM', TRUE),
('RULE_URGENT_PRESSURE', 'High-Urgency Hiring Pressure & Artificial Deadlines', 'Social Engineering', 'Artificial deadlines designed to rush applicants without verification.', '["urgent requirement","limited seats","offer expires today","apply within 1 hour","100% job guarantee"]', 12, 'MEDIUM', TRUE),
('RULE_WFH_ADVANCE', 'Work-From-Home Offer Requiring Advance Onboarding Payment', 'Financial Exploitation', 'Remote data-entry or typing roles requiring advance hardware or ID deposits.', '["work from home","data entry","typing job","laptop deposit","id card charge"]', 20, 'HIGH', TRUE),
('RULE_POOR_STRUCTURE', 'Vague, Misleading, or Poorly Structured Job Description', 'Content Quality', 'Descriptions lacking concrete duties or displaying heavy punctuation/casing anomalies.', '["just copy paste","simple mobile work","whatsapp me now","dm for salary"]', 10, 'LOW', TRUE),
('RULE_IDENTITY_MISMATCH', 'Inconsistent Recruiter, Company, or Channel Information', 'Cross-Field Consistency', 'Informal chat-only channels or mismatched email and application URL hosts.', '["telegram","whatsapp","signal"]', 16, 'HIGH', TRUE),
('RULE_FAKE_COMPANY_DB', 'Flagged Company or Suspicious Recruiter Registry Match', 'Threat Intelligence', 'Entity matches verified scam reports in the portal database.', '[]', 25, 'CRITICAL', TRUE);

INSERT IGNORE INTO companies (name, domain, website, industry, verification_status, reported_count, notes) VALUES
('Infosys Limited', 'infosys.com', 'https://www.infosys.com', 'IT Services & Consulting', 'VERIFIED', 0, 'Official hiring strictly via infosys.com with zero candidate fees.'),
('Tata Consultancy Services', 'tcs.com', 'https://www.tcs.com', 'Information Technology', 'VERIFIED', 0, 'Official recruitment uses NextStep portal and @tcs.com contacts.'),
('Apex Global Remote Solutions', 'apex-global-careers.xyz', 'http://apex-global-careers.xyz', 'Staffing / Data Entry', 'FLAGGED', 14, 'Verified reports of upfront registration fees before fake onboarding.'),
('QuickHire Staffing Hub', 'quickhire-hr-desk.top', 'http://quickhire-hr-desk.top', 'Recruitment Agency', 'FLAGGED', 9, 'Pattern of instant selection emails via Gmail demanding laptop deposits.');

INSERT IGNORE INTO notifications (user_id, title, message, type, is_read) VALUES
(NULL, 'Advisory: Fake Internship & Registration Fee Scams', 'Never pay refundable laptop deposits, training fees, or share OTPs during job applications.', 'SAFETY_ALERT', FALSE);
