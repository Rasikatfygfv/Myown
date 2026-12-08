export type PageId =
  | 'landing'
  | 'about'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'analyze'
  | 'result'
  | 'history'
  | 'report'
  | 'companies'
  | 'profile'
  | 'admin-dashboard'
  | 'admin-users'
  | 'admin-reports'
  | 'admin-rules';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: 'ROLE_USER' | 'ROLE_ADMIN';
  phone?: string;
  institutionOrOrg?: string;
}

export interface DetectedIndicator {
  ruleCode?: string;
  rule_code?: string;
  indicatorTitle?: string;
  indicator_title?: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  scoreContribution?: number;
  score_contribution?: number;
  explanation: string;
  matchedEvidence?: string;
  matched_evidence?: string;
}

export interface AnalysisReport {
  resultId: number;
  submissionId?: number;
  historyId?: number;
  isBookmarked?: boolean;
  analyzedAt?: string;
  riskScore: number;
  riskClassification: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
  classificationLabel?: string;
  summary: string;
  indicators: DetectedIndicator[];
  missingInfo: string[];
  recommendations: string[];
  submission?: {
    jobTitle: string;
    companyName: string;
    recruiterName: string;
    recruiterEmail: string;
    contactNumber: string;
    jobDescription: string;
    salaryOffered: string;
    applicationUrl: string;
    jobLocation: string;
    communicationChannel: string;
    registrationFee: number;
    additionalDetails: string;
  };
}

export interface HistoryItem {
  history_id: number;
  is_bookmarked: number;
  created_at: string;
  submission_id: number;
  job_title: string;
  company_name: string;
  recruiter_email: string;
  job_location: string;
  registration_fee: number;
  result_id: number;
  risk_score: number;
  risk_classification: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
  analyzed_at: string;
}

export interface CompanyRecord {
  id: number;
  name: string;
  domain: string;
  website: string;
  industry: string;
  verification_status: 'VERIFIED' | 'UNVERIFIED' | 'UNDER_REVIEW' | 'FLAGGED';
  reported_count: number;
  notes: string;
  updated_at: string;
}

export interface RecruiterRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  company_id: number | null;
  company_name?: string;
  verification_status: 'VERIFIED' | 'UNVERIFIED' | 'UNDER_REVIEW' | 'FLAGGED';
  report_count: number;
  notes: string;
}

export interface DetectionRuleRecord {
  id: number;
  rule_code: string;
  title: string;
  category: string;
  description: string;
  keywords_json: string;
  weight: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  is_active: number;
  updated_at: string;
}

export interface UserReportRecord {
  id: number;
  user_id: number;
  job_title: string;
  company_name: string;
  recruiter_name: string;
  recruiter_email: string;
  application_url: string;
  description: string;
  evidence_filename: string;
  evidence_original_name: string;
  evidence_mime: string;
  status: 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED_SCAM' | 'DISMISSED';
  admin_notes: string;
  created_at: string;
  reporter_name?: string;
  reporter_email?: string;
}

export interface NotificationRecord {
  id: number;
  user_id: number | null;
  title: string;
  message: string;
  type: 'INFO' | 'REPORT_UPDATE' | 'SAFETY_ALERT';
  is_read: number;
  created_at: string;
}
