import { useEffect, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, downloadAuthorizedBlob } from '../api.ts';
import { VerificationStatusText } from '../components/RiskLabel.tsx';
import type { CompanyRecord, DetectionRuleRecord, UserReportRecord } from '../types.ts';

interface AdminAnalytics {
  totalUsers: number;
  totalAnalyses: number;
  lowRiskCount: number;
  mediumRiskCount: number;
  highRiskCount: number;
  avgRiskScore: number;
  totalReports: number;
  pendingReports: number;
  verifiedScams: number;
  topIndicators: Array<{ name: string; severity: string; count: number }>;
  monthlyActivity: Array<{
    month: string;
    total: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
  }>;
}

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [announceOk, setAnnounceOk] = useState('');

  useEffect(() => {
    apiRequest<AdminAnalytics>('/api/admin/analytics').then(setData).catch(() => {});
  }, []);

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    setAnnounceOk('');
    await apiRequest('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title, message }),
    });
    setTitle('');
    setMessage('');
    setAnnounceOk('Safety advisory published to all users.');
  };

  if (!data) {
    return <div className="py-12 text-sm text-slate-500">Loading administrator analytics...</div>;
  }

  const distChart = [
    { name: 'Low Risk', value: data.lowRiskCount, fill: '#16A34A' },
    { name: 'Medium Risk', value: data.mediumRiskCount, fill: '#D97706' },
    { name: 'High Risk', value: data.highRiskCount, fill: '#DC2626' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Administrator Threat Analytics</h1>
        <p className="text-sm text-slate-600">
          Platform-wide analysis volume, risk classification distribution, pending reports, and monthly trend telemetry.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{data.totalUsers}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Total Analyses</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{data.totalAnalyses}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">High-Risk Results</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">{data.highRiskCount}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Average Risk Score</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{data.avgRiskScore}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Submitted Reports</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{data.totalReports}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Pending Reviews</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{data.pendingReports}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Monthly Analysis Activity</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="lowRisk" name="Low Risk" stackId="a" fill="#16A34A" />
                <Bar dataKey="mediumRisk" name="Medium Risk" stackId="a" fill="#D97706" />
                <Bar dataKey="highRisk" name="High Risk" stackId="a" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Overall Risk Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {distChart.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Indicators + Safety Broadcast */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Most Frequent Warning Signs</h2>
          <div className="divide-y divide-slate-100">
            {data.topIndicators.map((ind) => (
              <div key={ind.name} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-800">{ind.name}</span>
                <span className="font-mono tabular-nums text-xs font-semibold text-slate-600">
                  {ind.severity} · {ind.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Publish Safety Advisory</h2>
          {announceOk && <div className="mb-3 p-2.5 text-xs bg-emerald-50 text-emerald-800 rounded">{announceOk}</div>}
          <form onSubmit={handleBroadcast} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Advisory Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Advisory Message</label>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md cursor-pointer"
            >
              Broadcast Alert
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<
    Array<{
      id: number;
      full_name: string;
      email: string;
      institution_or_org: string;
      role_name: string;
      is_active: number;
      analysis_count: number;
      report_count: number;
      created_at: string;
    }>
  >([]);
  const [error, setError] = useState('');

  const loadUsers = () => {
    apiRequest<{ users: typeof users }>('/api/admin/users')
      .then((res) => setUsers(res.users))
      .catch((err) => setError((err as Error).message));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const toggleStatus = async (id: number, currentActive: number) => {
    setError('');
    try {
      await apiRequest(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: currentActive !== 1 }),
      });
      loadUsers();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">User Management</h1>
        <p className="text-sm text-slate-600">Inspect registered users, activity counts, and account status.</p>
      </div>
      {error && <div className="p-3 rounded bg-red-50 text-xs text-red-800">{error}</div>}
      <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Name</th>
              <th className="py-3 px-4 font-semibold">Email</th>
              <th className="py-3 px-4 font-semibold">Role</th>
              <th className="py-3 px-4 font-semibold text-right">Analyses</th>
              <th className="py-3 px-4 font-semibold text-right">Reports</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium text-slate-900">
                  <div>{u.full_name}</div>
                  <div className="text-xs text-slate-500">{u.institution_or_org || '—'}</div>
                </td>
                <td className="py-3 px-4 font-mono text-xs text-slate-700">{u.email}</td>
                <td className="py-3 px-4 text-xs font-mono text-slate-700">{u.role_name}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{u.analysis_count}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{u.report_count}</td>
                <td className="py-3 px-4 text-xs font-semibold">
                  <span className={u.is_active === 1 ? 'text-emerald-700' : 'text-red-700'}>
                    {u.is_active === 1 ? 'Active' : 'Suspended'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  {u.role_name !== 'ROLE_ADMIN' && (
                    <button
                      type="button"
                      onClick={() => toggleStatus(u.id, u.is_active)}
                      className="px-3 py-1 text-xs font-semibold border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                    >
                      {u.is_active === 1 ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const [reports, setReports] = useState<UserReportRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [feedback, setFeedback] = useState<
    Array<{
      id: number;
      full_name: string;
      email: string;
      rating: number;
      category: string;
      message: string;
      admin_response: string;
    }>
  >([]);
  const [noteMap, setNoteMap] = useState<Record<number, string>>({});
  const [fbReplyMap, setFbReplyMap] = useState<Record<number, string>>({});
  const [newCompany, setNewCompany] = useState({
    name: '',
    domain: '',
    website: '',
    industry: '',
    verificationStatus: 'VERIFIED',
    notes: '',
  });
  const [msg, setMsg] = useState('');

  const loadAll = () => {
    apiRequest<{ reports: UserReportRecord[] }>('/api/admin/reports').then((r) => setReports(r.reports));
    apiRequest<{ companies: CompanyRecord[] }>('/api/companies').then((c) => setCompanies(c.companies));
    apiRequest<{ feedback: typeof feedback }>('/api/admin/feedback').then((f) => setFeedback(f.feedback));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateReportStatus = async (reportId: number, status: string) => {
    await apiRequest(`/api/admin/reports/${reportId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminNotes: noteMap[reportId] || '' }),
    });
    setMsg(`Report #${reportId} updated to ${status}.`);
    loadAll();
  };

  const updateCompanyStatus = async (company: CompanyRecord, nextStatus: string) => {
    await apiRequest(`/api/admin/companies/${company.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        domain: company.domain,
        website: company.website,
        industry: company.industry,
        verificationStatus: nextStatus,
        notes: company.notes,
      }),
    });
    setMsg(`Updated ${company.name} to ${nextStatus}.`);
    loadAll();
  };

  const handleAddCompany = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/companies', {
      method: 'POST',
      body: JSON.stringify(newCompany),
    });
    setNewCompany({ name: '', domain: '', website: '', industry: '', verificationStatus: 'VERIFIED', notes: '' });
    setMsg('Company record added.');
    loadAll();
  };

  const sendFeedbackReply = async (id: number) => {
    await apiRequest(`/api/admin/feedback/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ adminResponse: fbReplyMap[id] || '' }),
    });
    setMsg('Feedback response saved.');
    loadAll();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Report Moderation, Company Verification &amp; Feedback
        </h1>
        <p className="text-sm text-slate-600">
          Review submitted scam reports, inspect evidence, verify or flag corporate entities, and respond to user feedback.
        </p>
      </div>

      {msg && <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}

      {/* Submitted Reports Queue */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">User Scam Reports ({reports.length})</h2>
        </div>
        {reports.length === 0 ? (
          <div className="p-8 text-sm text-slate-500 text-center">No scam reports submitted yet.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {reports.map((r) => (
              <div key={r.id} className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      #{r.id} · {r.job_title} at {r.company_name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Reported by {r.reporter_name} ({r.reporter_email}) · Recruiter: {r.recruiter_email || 'N/A'}
                    </p>
                  </div>
                  <VerificationStatusText status={r.status} />
                </div>
                <p className="text-sm text-slate-700">{r.description}</p>
                {r.evidence_filename && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadAuthorizedBlob(
                        `/api/reports/${r.id}/evidence`,
                        r.evidence_original_name || `evidence-${r.id}`
                      )
                    }
                    className="text-xs font-semibold text-blue-800 hover:underline cursor-pointer"
                  >
                    Download Evidence File ({r.evidence_original_name})
                  </button>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Admin review notes..."
                    value={noteMap[r.id] ?? r.admin_notes ?? ''}
                    onChange={(e) => setNoteMap({ ...noteMap, [r.id]: e.target.value })}
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => updateReportStatus(r.id, 'UNDER_REVIEW')}
                    className="px-3 py-1.5 text-xs font-semibold border border-amber-300 text-amber-800 rounded hover:bg-amber-50 cursor-pointer"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReportStatus(r.id, 'VERIFIED_SCAM')}
                    className="px-3 py-1.5 text-xs font-semibold bg-red-700 text-white rounded hover:bg-red-800 cursor-pointer"
                  >
                    Verify Scam &amp; Flag
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReportStatus(r.id, 'DISMISSED')}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 text-slate-700 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Company Registry Management */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Add Verified or Flagged Company</h2>
          <form onSubmit={handleAddCompany} className="space-y-3">
            <input
              type="text"
              required
              placeholder="Company Name *"
              value={newCompany.name}
              onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Official Domain (e.g. acme.com)"
                value={newCompany.domain}
                onChange={(e) => setNewCompany({ ...newCompany, domain: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <select
                value={newCompany.verificationStatus}
                onChange={(e) => setNewCompany({ ...newCompany, verificationStatus: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="VERIFIED">VERIFIED</option>
                <option value="UNDER_REVIEW">UNDER REVIEW</option>
                <option value="FLAGGED">FLAGGED</option>
                <option value="UNVERIFIED">UNVERIFIED</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Website URL"
              value={newCompany.website}
              onChange={(e) => setNewCompany({ ...newCompany, website: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              placeholder="Industry"
              value={newCompany.industry}
              onChange={(e) => setNewCompany({ ...newCompany, industry: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <textarea
              rows={2}
              placeholder="Verification notes..."
              value={newCompany.notes}
              onChange={(e) => setNewCompany({ ...newCompany, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer"
            >
              Save Company Record
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 border border-slate-200 rounded-lg bg-white overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Manage Company Records</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Company</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {companies.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {c.name} <span className="font-mono text-slate-500">({c.domain || 'no domain'})</span>
                  </td>
                  <td className="py-2.5 px-4">
                    <VerificationStatusText status={c.verification_status} />
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => updateCompanyStatus(c, 'VERIFIED')}
                      className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCompanyStatus(c, 'FLAGGED')}
                      className="text-red-700 font-semibold hover:underline cursor-pointer"
                    >
                      Flag
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Feedback Review */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">User Feedback ({feedback.length})</h2>
        </div>
        {feedback.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No feedback entries submitted yet.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {feedback.map((f) => (
              <div key={f.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    {f.full_name} ({f.email}) · {f.category}
                  </span>
                  <span className="font-mono font-semibold text-slate-700">{f.rating} / 5</span>
                </div>
                <p className="text-sm text-slate-700">{f.message}</p>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Write administrator response..."
                    value={fbReplyMap[f.id] ?? f.admin_response ?? ''}
                    onChange={(e) => setFbReplyMap({ ...fbReplyMap, [f.id]: e.target.value })}
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => sendFeedbackReply(f.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded cursor-pointer"
                  >
                    Save Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminRulesPage() {
  const [rules, setRules] = useState<DetectionRuleRecord[]>([]);
  const [editing, setEditing] = useState<DetectionRuleRecord | null>(null);
  const [editKeywords, setEditKeywords] = useState('');
  const [newRule, setNewRule] = useState({
    ruleCode: '',
    title: '',
    category: 'Custom Indicator',
    description: '',
    keywords: '',
    weight: 15,
    severity: 'MEDIUM',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadRules = () => {
    apiRequest<{ rules: DetectionRuleRecord[] }>('/api/admin/rules')
      .then((res) => setRules(res.rules))
      .catch(() => {});
  };

  useEffect(() => {
    loadRules();
  }, []);

  const startEdit = (rule: DetectionRuleRecord) => {
    setEditing({ ...rule });
    try {
      const arr = JSON.parse(rule.keywords_json);
      setEditKeywords(Array.isArray(arr) ? arr.join(', ') : '');
    } catch {
      setEditKeywords('');
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    try {
      await apiRequest(`/api/admin/rules/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editing.title,
          category: editing.category,
          description: editing.description,
          keywords: editKeywords,
          weight: editing.weight,
          severity: editing.severity,
          isActive: editing.is_active === 1,
        }),
      });
      setEditing(null);
      setMsg('Detection rule updated. Future job analyses will apply the updated configuration.');
      loadRules();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreateRule = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/rules', {
        method: 'POST',
        body: JSON.stringify(newRule),
      });
      setNewRule({
        ruleCode: '',
        title: '',
        category: 'Custom Indicator',
        description: '',
        keywords: '',
        weight: 15,
        severity: 'MEDIUM',
      });
      setMsg('New detection rule added.');
      loadRules();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const toggleRuleActive = async (rule: DetectionRuleRecord) => {
    let kws = '';
    try {
      const parsed = JSON.parse(rule.keywords_json);
      kws = Array.isArray(parsed) ? parsed.join(', ') : '';
    } catch {
      kws = '';
    }
    await apiRequest(`/api/admin/rules/${rule.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: rule.title,
        category: rule.category,
        description: rule.description,
        keywords: kws,
        weight: rule.weight,
        severity: rule.severity,
        isActive: rule.is_active !== 1,
      }),
    });
    loadRules();
  };

  const deleteRule = async (id: number) => {
    await apiRequest(`/api/admin/rules/${id}`, { method: 'DELETE' });
    loadRules();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Scam Detection Rules &amp; Weights</h1>
        <p className="text-sm text-slate-600">
          Configure detection rules, indicator weights (1–50), severity levels, and keyword triggers evaluated by the scoring engine.
        </p>
      </div>

      {msg && <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{msg}</div>}
      {error && <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      {editing && (
        <form onSubmit={handleSaveEdit} className="border border-blue-200 rounded-lg p-6 bg-blue-50/40 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Editing {editing.rule_code}</h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-slate-600 hover:underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            />
            <input
              type="number"
              min={1}
              max={50}
              required
              value={editing.weight}
              onChange={(e) => setEditing({ ...editing, weight: Number(e.target.value) })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-mono"
            />
            <select
              value={editing.severity}
              onChange={(e) =>
                setEditing({ ...editing, severity: e.target.value as DetectionRuleRecord['severity'] })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <input
            type="text"
            placeholder="Comma-separated keywords"
            value={editKeywords}
            onChange={(e) => setEditKeywords(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-mono"
          />
          <textarea
            rows={2}
            value={editing.description}
            onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          />
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer"
          >
            Save Rule Configuration
          </button>
        </form>
      )}

      {/* Rules Table */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Rule</th>
              <th className="py-3 px-4 font-semibold">Category</th>
              <th className="py-3 px-4 font-semibold">Severity</th>
              <th className="py-3 px-4 font-semibold text-right">Weight</th>
              <th className="py-3 px-4 font-semibold">State</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rules.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{r.title}</div>
                  <div className="text-xs font-mono text-slate-500">{r.rule_code}</div>
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">{r.category}</td>
                <td className="py-3 px-4 text-xs font-mono font-semibold text-slate-800">{r.severity}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">+{r.weight}</td>
                <td className="py-3 px-4 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleRuleActive(r)}
                    className={`font-semibold cursor-pointer ${
                      r.is_active === 1 ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {r.is_active === 1 ? 'Enabled' : 'Disabled'}
                  </button>
                </td>
                <td className="py-3 px-4 text-right space-x-3 text-xs whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => startEdit(r)}
                    className="font-semibold text-blue-800 hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                  {!r.rule_code.startsWith('RULE_UPFRONT') && (
                    <button
                      type="button"
                      onClick={() => deleteRule(r.id)}
                      className="font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Custom Rule */}
      <form onSubmit={handleCreateRule} className="border border-slate-200 rounded-lg p-6 bg-white space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Add Custom Detection Rule</h2>
        <div className="grid md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="RULE_CRYPTO_WALLET"
            value={newRule.ruleCode}
            onChange={(e) => setNewRule({ ...newRule, ruleCode: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
          />
          <input
            type="text"
            required
            placeholder="Rule Title"
            value={newRule.title}
            onChange={(e) => setNewRule({ ...newRule, title: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md md:col-span-2"
          />
          <input
            type="number"
            min={1}
            max={50}
            required
            value={newRule.weight}
            onChange={(e) => setNewRule({ ...newRule, weight: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
          />
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Category"
            value={newRule.category}
            onChange={(e) => setNewRule({ ...newRule, category: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <select
            value={newRule.severity}
            onChange={(e) => setNewRule({ ...newRule, severity: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <input
            type="text"
            placeholder="Keywords (comma separated)"
            value={newRule.keywords}
            onChange={(e) => setNewRule({ ...newRule, keywords: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
          />
        </div>
        <textarea
          required
          rows={2}
          placeholder="Explain why this rule indicates recruitment risk..."
          value={newRule.description}
          onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
        <button
          type="submit"
          className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md cursor-pointer"
        >
          Add Detection Rule
        </button>
      </form>
    </div>
  );
}
