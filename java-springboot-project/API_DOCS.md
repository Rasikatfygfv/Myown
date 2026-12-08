# REST API Documentation

## Authentication
- `GET /api/auth/admin-status` — Check whether an administrator account exists.
- `POST /api/auth/bootstrap-admin` — One-time initial administrator setup (locks after first admin is created).
- `POST /api/auth/register` — Register a new user (`ROLE_USER`), BCrypt password hashing.
- `POST /api/auth/login` — Authenticate and receive a JWT Bearer token.
- `GET /api/auth/me` — Fetch authenticated user profile.
- `PUT /api/auth/profile` — Update user profile and optionally change password.

## Job Analysis & History
- `POST /api/jobs/analyze` — Submit job details; executes `ScamDetectionEngine` and persists submission, result, indicators, and history.
- `GET /api/history` — Retrieve authenticated user's analysis history.
- `PATCH /api/history/{id}/bookmark` — Toggle bookmark flag on a saved analysis.
- `DELETE /api/history/{id}` — Remove an analysis from personal history.
- `GET /api/analyses/{resultId}/pdf` — Download formatted PDF risk assessment report.

## Company Verification & User Reports
- `GET /api/companies?q=&status=` — Search verified, under-review, and flagged companies/recruiters.
- `POST /api/reports` — Multipart form submission with optional evidence file (`PNG/JPG/WEBP/PDF <= 5MB`) and 24-hour duplicate hash protection.
- `GET /api/reports/my` — Retrieve user's submitted reports.
- `GET /api/reports/{id}/evidence` — Download attached evidence (restricted to report owner and `ROLE_ADMIN`).

## Notifications & Feedback
- `GET /api/notifications` — List personal notifications and global safety advisories.
- `POST /api/feedback` — Submit user rating and feedback.

## Administration (`ROLE_ADMIN` Required)
- `GET /api/admin/analytics` — Platform totals, risk distribution, and top indicators.
- `GET /api/admin/users` & `PATCH /api/admin/users/{id}/status` — Manage registered users.
- `GET /api/admin/reports` & `PATCH /api/admin/reports/{id}` — Review reports and notify submitters.
- `GET /api/admin/rules` & `PUT /api/admin/rules/{id}` — Configure weighted detection rules.
- `POST /api/admin/companies` — Add or verify company registry entries.
