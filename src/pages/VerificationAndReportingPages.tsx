import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Search, Upload } from 'lucide-react';
import { apiRequest, downloadAuthorizedBlob } from '../api.ts';
import { VerificationStatusText } from '../components/RiskLabel.tsx';
import type {
  AuthUser,
  CompanyRecord,
  NotificationRecord,
  RecruiterRecord,
  UserReportRecord,
} from '../types.ts';

export function ReportSuspiciousJobPage() {
  const [form, setForm] = useState({
    jobTitle: '',
    companyName: '',
    recruiterName: '',
    recruiterEmail: '',
    applicationUrl: '',
    description: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [reports, setReports] = useState<UserReportRecord[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReports = () => {
    apiRequest<{ reports: UserReportRecord[] }>('/api/reports/my')
      .then((res) => setReports(res.reports))
      .catch(() => {});
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('jobTitle', form.jobTitle);
      fd.append('companyName', form.companyName);
      fd.append('recruiterName', form.recruiterName);
      fd.append('recruiterEmail', form.recruiterEmail);
      fd.append('applicationUrl', form.applicationUrl);
      fd.append('description', form.description);
      if (file) {
        fd.append('evidence', file);
      }

      await apiRequest('/api/reports', { method: 'POST', body: fd });
      setSuccess('Report submitted for administrator verification.');
      setForm({
        jobTitle: '',
        companyName: '',
        recruiterName: '',
        recruiterEmail: '',
        applicationUrl: '',
        description: '',
      });
      setFile(null);
      loadReports();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Report Suspicious Job or Recruiter</h1>
        <p className="text-sm text-slate-600">
          Submit fraudulent job advertisements with optional screenshot or PDF evidence. Companies are reviewed by administrators before being flagged.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Submit New Report</h2>
          {error && (
            <div className="mb-4 p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">{error}</div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-md border border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
              {success}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title *</label>
                <input
                  type="text"
                  required
                  value={form.jobTitle}
                  onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Recruiter Name</label>
                <input
                  type="text"
                  value={form.recruiterName}
                  onChange={(e) => setForm({ ...form, recruiterName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Recruiter Email</label>
                <input
                  type="email"
                  value={form.recruiterEmail}
                  onChange={(e) => setForm({ ...form, recruiterEmail: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Application URL</label>
              <input
                type="text"
                placeholder="https://..."
                value={form.applicationUrl}
                onChange={(e) => setForm({ ...form, applicationUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supporting Description *</label>
              <textarea
                required
                minLength={20}
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Evidence Upload (PNG, JPG, WEBP, or PDF, max 5MB)
              </label>
              <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-md text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                <Upload className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>{file ? file.name : 'Choose evidence file...'}</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md cursor-pointer"
            >
              {submitting ? 'Submitting Report...' : 'Submit Scam Report'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-6 border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Your Submitted Reports ({reports.length})</h2>
          </div>
          {reports.length === 0 ? (
            <div className="p-8 text-sm text-slate-500 text-center">You have not submitted any scam reports yet.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {reports.map((r) => (
                <div key={r.id} className="p-5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {r.job_title} · {r.company_name}
                    </h3>
                    <VerificationStatusText status={r.status} />
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2">{r.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                    <span>Submitted: {r.created_at}</span>
                    {r.evidence_filename && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadAuthorizedBlob(
                            `/api/reports/${r.id}/evidence`,
                            r.evidence_original_name || `evidence-${r.id}`
                          )
                        }
                        className="text-blue-800 hover:underline cursor-pointer"
                      >
                        Download Evidence ({r.evidence_original_name})
                      </button>
                    )}
                  </div>
                  {r.admin_notes && (
                    <p className="mt-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-3 py-1.5">
                      Admin Note: {r.admin_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CompanyVerificationPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [recruiters, setRecruiters] = useState<RecruiterRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDirectory = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    apiRequest<{ companies: CompanyRecord[]; recruiters: RecruiterRecord[] }>(`/api/companies?${params.toString()}`)
      .then((res) => {
        setCompanies(res.companies);
        setRecruiters(res.recruiters);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDirectory();
  }, [statusFilter]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
          Company &amp; Recruiter Verification Registry
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Search verified corporate domains and administrator-reviewed entity records. A company is never marked as flagged solely from a single unverified user submission.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search company name, domain, or industry..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadDirectory()}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
          />
        </div>
        <button
          type="button"
          onClick={loadDirectory}
          className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-md cursor-pointer"
        >
          Search
        </button>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {['ALL', 'VERIFIED', 'UNDER_REVIEW', 'FLAGGED', 'UNVERIFIED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Company Records</h2>
        </div>
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Searching registry...</div>
        ) : companies.length === 0 ? (
          <div className="p-8 text-sm text-slate-500 text-center">No matching companies found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Company</th>
                <th className="py-3 px-4 font-semibold">Domain</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Reports</th>
                <th className="py-3 px-4 font-semibold">Verification Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {companies.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-slate-900">
                    <div>{c.name}</div>
                    <div className="text-xs text-slate-500">{c.industry}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">
                    {c.domain || '—'}
                    {c.website && c.website.startsWith('https://') && (
                      <a
                        href={c.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 ml-2 text-blue-800 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <VerificationStatusText status={c.verification_status} />
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{c.reported_count}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 max-w-md">{c.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Recruiter Contact Registry</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Recruiter Name</th>
              <th className="py-3 px-4 font-semibold">Email</th>
              <th className="py-3 px-4 font-semibold">Associated Company</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Reports</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {recruiters.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium text-slate-900">{r.name}</td>
                <td className="py-3 px-4 font-mono text-xs text-slate-700">{r.email}</td>
                <td className="py-3 px-4 text-slate-600">{r.company_name || 'Independent / Unverified'}</td>
                <td className="py-3 px-4">
                  <VerificationStatusText status={r.verification_status} />
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{r.report_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function UserProfilePage({
  user,
  onProfileUpdated,
}: {
  user: AuthUser;
  onProfileUpdated: (name: string) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone || '');
  const [institutionOrOrg, setInstitutionOrOrg] = useState(user.institutionOrOrg || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Feedback & Notifications
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('Detection Accuracy');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackList, setFeedbackList] = useState<
    Array<{ id: number; rating: number; category: string; message: string; admin_response: string; created_at: string }>
  >([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [fbSuccess, setFbSuccess] = useState('');

  const loadExtras = () => {
    apiRequest<{
      feedback: Array<{
        id: number;
        rating: number;
        category: string;
        message: string;
        admin_response: string;
        created_at: string;
      }>;
    }>('/api/feedback/my')
      .then((res) => setFeedbackList(res.feedback))
      .catch(() => {});
    apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications')
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  };

  useEffect(() => {
    apiRequest<{ fullName: string; phone: string; institutionOrOrg: string }>('/api/auth/me')
      .then((me) => {
        setFullName(me.fullName);
        setPhone(me.phone || '');
        setInstitutionOrOrg(me.institutionOrOrg || '');
      })
      .catch(() => {});
    loadExtras();
  }, []);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, institutionOrOrg, currentPassword, newPassword }),
      });
      setProfileMsg('Profile saved successfully.');
      setCurrentPassword('');
      setNewPassword('');
      onProfileUpdated(fullName);
    } catch (err) {
      setProfileErr((err as Error).message);
    }
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFbSuccess('');
    await apiRequest('/api/feedback', {
      method: 'POST',
      body: JSON.stringify({ rating, category, message: feedbackMessage }),
    });
    setFeedbackMessage('');
    setFbSuccess('Thank you. Your feedback has been recorded.');
    loadExtras();
  };

  const markRead = async (id: number) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    loadExtras();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account Profile, Feedback &amp; Alerts</h1>
        <p className="text-sm text-slate-600">Manage your account credentials, review notifications, and submit feedback.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Profile Settings</h2>
          {profileErr && <div className="mb-3 p-2.5 text-xs text-red-800 bg-red-50 rounded">{profileErr}</div>}
          {profileMsg && <div className="mb-3 p-2.5 text-xs text-emerald-800 bg-emerald-50 rounded">{profileMsg}</div>}
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Institution / Organization</label>
                <input
                  type="text"
                  value={institutionOrOrg}
                  onChange={(e) => setInstitutionOrOrg(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password (if changing)</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md cursor-pointer"
            >
              Save Profile
            </button>
          </form>
        </div>

        <div className="lg:col-span-6 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Submit Portal Feedback</h2>
          {fbSuccess && <div className="mb-3 p-2.5 text-xs text-emerald-800 bg-emerald-50 rounded">{fbSuccess}</div>}
          <form onSubmit={handleFeedbackSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rating (1–5)</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option>Detection Accuracy</option>
                  <option>Report Review Experience</option>
                  <option>PDF Report Export</option>
                  <option>Feature Suggestion</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Comments</label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={feedbackMessage}
                onChange={(e) => setFeedbackMessage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md cursor-pointer"
            >
              Submit Feedback
            </button>
          </form>

          {feedbackList.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-700">Your Previous Feedback</p>
              {feedbackList.map((f) => (
                <div key={f.id} className="text-xs text-slate-600 pb-2 border-b border-slate-100 last:border-none">
                  <span className="font-semibold text-slate-900">
                    {f.category} ({f.rating}/5):
                  </span>{' '}
                  {f.message}
                  {f.admin_response && (
                    <p className="mt-1 text-blue-800">Admin Response: {f.admin_response}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg p-6 bg-white">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Notifications &amp; Safety Advisories</h2>
        <div className="divide-y divide-slate-200">
          {notifications.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">{n.created_at}</p>
              </div>
              {!n.is_read && n.user_id !== null && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
