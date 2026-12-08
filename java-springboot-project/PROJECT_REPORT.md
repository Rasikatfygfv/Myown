# Engineering Micro-Project Report: Fake Job & Recruitment Scam Detection Portal

## 1. Problem Statement
Students and early-career job seekers are frequently targeted by fraudulent job advertisements, fake internship offers, upfront registration fee schemes, and phishing interviews conducted on informal messaging platforms. Existing job boards lack transparent, explainable screening tools that let candidates audit suspicious postings before paying fees or sharing sensitive identity data.

## 2. System Architecture
The portal follows a layered Spring Boot architecture:
- **Presentation Layer**: Responsive HTML5 / CSS3 / Bootstrap 5 / JavaScript client communicating via JSON REST APIs with Bearer JWT tokens.
- **Security Layer**: Spring Security stateless filter chain (`JwtAuthenticationFilter`), BCrypt password hashing (`BCryptPasswordEncoder`), role-based authorization (`ROLE_USER`, `ROLE_ADMIN`), input validation, and confined multipart file storage.
- **Detection Engine (`ScamDetectionEngine`)**: Deterministic, configurable 12-rule weighted scoring engine reading active rule definitions and keywords from the relational database. Separates missing fields from verified fraud evidence.
- **Persistence Layer**: Spring Data JPA over normalized 12-table MySQL schema (`roles`, `users`, `companies`, `recruiters`, `detection_rules`, `job_submissions`, `detection_results`, `detection_indicators`, `analysis_history`, `user_reports`, `notifications`, `feedback`).
- **Reporting Layer**: OpenPDF server-side PDF generator producing printable risk assessment reports.

## 3. Weighted Risk Scoring Model
Each active rule contributes a configurable integer weight (`1–50`) when triggered. The aggregate score is clamped to `[0, 100]`:
- `0–29`: **Low Risk** (Potentially Legitimate Job Posting)
- `30–59`: **Medium Risk** (Suspicious Job Posting)
- `60–100`: **High Risk** (High-Risk / Potentially Fraudulent Job Posting)

## 4. Test Cases Summary
| ID | Scenario | Expected Outcome |
|---|---|---|
| TC-01 | User registration with valid details | HTTP 201, BCrypt hash stored, `ROLE_USER` assigned |
| TC-02 | Duplicate email registration | HTTP 400/409 validation error |
| TC-03 | Job posting with registration fee + OTP request | `HIGH_RISK` (>= 60), both critical indicators listed |
| TC-04 | Verified corporate email + structured interview | `LOW_RISK` (0–29), zero fee/OTP flags |
| TC-05 | Missing recruiter phone/URL only | Listed under `missingInfo`, NOT scored as fraud evidence |
| TC-06 | Standard user accessing `/api/admin/analytics` | HTTP 403 Forbidden |
| TC-07 | Duplicate scam report within 24 hours | HTTP 409 Conflict |
| TC-08 | Unsupported file extension upload (`.exe`) | HTTP 400 Rejected |
| TC-09 | PDF report export for owned result | HTTP 200 `application/pdf` stream |
