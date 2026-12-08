import { useEffect, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bookmark, Download, FileSearch, Search, Trash2 } from 'lucide-react';
import { apiRequest, downloadAuthorizedBlob } from '../api.ts';
import { RiskClassificationText } from '../components/RiskLabel.tsx';
import type { AnalysisReport, HistoryItem, NotificationRecord, PageId } from '../types.ts';

interface UserDashboardData {
  totalAnalyzed: number;
  lowRiskCount: number;
  mediumRiskCount: number;
  highRiskCount: number;
  bookmarkedCount: number;
  totalReports: number;
  recentAnalyses: Array<{
    history_id: number;
    is_bookmarked: number;
    job_title: string;
    company_name: string;
    result_id: number;
    risk_score: number;
    risk_classification: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
    analyzed_at: string;
  }>;
  topIndicators: Array<{ name: string; value: number }>;
}

export function UserDashboardPage({
  onNavigate,
  onOpenResult,
}: {
  onNavigate: (page: PageId) => void;
  onOpenResult: (resultId: number) => void;
}) {
  const [data, setData] = useState<UserDashboardData | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<UserDashboardData>('/api/dashboard/user'),
      apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications'),
    ])
      .then(([dash, notifRes]) => {
        setData(dash);
        setNotifications(notifRes.notifications);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-sm text-slate-500">Loading dashboard metrics...</div>;
  }

  const distributionData = [
    { name: 'Low Risk', count: data?.lowRiskCount || 0, fill: '#16A34A' },
    { name: 'Medium Risk', count: data?.mediumRiskCount || 0, fill: '#D97706' },
    { name: 'High Risk', count: data?.highRiskCount || 0, fill: '#DC2626' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Personal Verification Dashboard</h1>
          <p className="text-sm text-slate-600">Summary of your analyzed job postings, saved bookmarks, and safety advisories.</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('analyze')}
          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md transition-colors whitespace-nowrap cursor-pointer"
        >
          Analyze New Job
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Jobs Analyzed</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{data?.totalAnalyzed || 0}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Low Risk</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{data?.lowRiskCount || 0}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Medium Risk</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{data?.mediumRiskCount || 0}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">High Risk</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">{data?.highRiskCount || 0}</p>
        </div>
        <div className="border border-slate-200 rounded-lg p-4 bg-white">
          <p className="text-xs text-slate-500">Reports Filed</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{data?.totalReports || 0}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Risk Classification Breakdown</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {distributionData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Frequently Detected Scam Indicators</h2>
          <div className="space-y-3">
            {data && data.topIndicators.length > 0 ? (
              data.topIndicators.map((ind) => (
                <div key={ind.name} className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 last:border-none text-sm">
                  <span className="text-slate-700 truncate">{ind.name}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">{ind.value}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No indicator hits recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent History & Notifications */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent Analyses</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-blue-800 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {data && data.recentAnalyses.length > 0 ? (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Job Title</th>
                  <th className="py-3 px-4 font-semibold">Company</th>
                  <th className="py-3 px-4 font-semibold">Assessment</th>
                  <th className="py-3 px-4 font-semibold text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.recentAnalyses.map((item) => (
                  <tr
                    key={item.result_id}
                    onClick={() => onOpenResult(item.result_id)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">{item.job_title}</td>
                    <td className="py-3 px-4 text-slate-600">{item.company_name}</td>
                    <td className="py-3 px-4">
                      <RiskClassificationText classification={item.risk_classification} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {item.risk_score}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 mb-3">You have not analyzed any job postings yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('analyze')}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer"
              >
                Analyze First Job
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Safety Alerts &amp; Notifications</h2>
          <div className="space-y-4">
            {notifications.slice(0, 4).map((n) => (
              <div key={n.id} className="pb-3 border-b border-slate-100 last:border-none">
                <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">{n.created_at}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalyzeJobPage({ onAnalysisComplete }: { onAnalysisComplete: (report: AnalysisReport) => void }) {
  const [form, setForm] = useState({
    jobTitle: '',
    companyName: '',
    recruiterName: '',
    recruiterEmail: '',
    contactNumber: '',
    jobDescription: '',
    salaryOffered: '',
    applicationUrl: '',
    jobLocation: '',
    communicationChannel: 'Official Corporate Portal',
    registrationFee: '0',
    additionalDetails: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadScamPreset = () => {
    setForm({
      jobTitle: 'Remote Data Entry Associate (Urgent Joining)',
      companyName: 'Apex Global Remote Solutions',
      recruiterName: 'Elena Vance',
      recruiterEmail: 'apex.hiring.desk2026@gmail.com',
      contactNumber: '+1-555-0194',
      jobDescription:
        'URGENT REQUIREMENT!! Work from home data entry job. Earn 5000 daily with NO INTERVIEW and direct joining! Limited seats, apply within 1 hour. Candidates must pay a refundable laptop security deposit and share bank OTP for salary setup.',
      salaryOffered: 'Rs. 1,50,000 per month',
      applicationUrl: 'http://bit.ly/apex-direct-join',
      jobLocation: 'Remote',
      communicationChannel: 'WhatsApp',
      registrationFee: '2500',
      additionalDetails: 'Recruiter asked for UPI payment of Rs. 2,500 before issuing the offer letter.',
    });
  };

  const loadLegitPreset = () => {
    setForm({
      jobTitle: 'Java Backend Developer',
      companyName: 'Infosys Limited',
      recruiterName: 'Ananya Sharma',
      recruiterEmail: 'campus.talent@infosys.com',
      contactNumber: '+91-80-28520261',
      jobDescription:
        'Design and maintain scalable Spring Boot microservices, MySQL relational schemas, and automated JUnit test suites. Selection includes an online coding evaluation followed by technical and HR interviews.',
      salaryOffered: 'INR 7,50,000 per annum',
      applicationUrl: 'https://www.infosys.com/careers',
      jobLocation: 'Bengaluru, India',
      communicationChannel: 'Official Corporate Portal',
      registrationFee: '0',
      additionalDetails: 'Verified campus placement notification.',
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const report = await apiRequest<AnalysisReport>('/api/jobs/analyze', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          registrationFee: Number(form.registrationFee || 0),
        }),
      });
      onAnalysisComplete({
        ...report,
        submission: {
          ...form,
          registrationFee: Number(form.registrationFee || 0),
        },
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Analyze Job Posting</h1>
          <p className="text-sm text-slate-600">
            Provide all known job advertisement and recruiter details for explainable 12-rule risk scoring.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadScamPreset}
            className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-md cursor-pointer"
          >
            Load High-Risk Sample
          </button>
          <button
            type="button"
            onClick={loadLegitPreset}
            className="px-3 py-1.5 text-xs font-medium text-emerald-700 border border-emerald-200 hover:bg-emerald-50 rounded-md cursor-pointer"
          >
            Load Legitimate Sample
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="border border-slate-200 rounded-lg p-6 bg-white space-y-5">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title *</label>
            <input
              type="text"
              required
              value={form.jobTitle}
              onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
            <input
              type="text"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Recruiter Name</label>
            <input
              type="text"
              value={form.recruiterName}
              onChange={(e) => setForm({ ...form, recruiterName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Recruiter Email</label>
            <input
              type="email"
              value={form.recruiterEmail}
              onChange={(e) => setForm({ ...form, recruiterEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number</label>
            <input
              type="text"
              value={form.contactNumber}
              onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Salary Offered</label>
            <input
              type="text"
              placeholder="e.g. INR 6,00,000 per annum"
              value={form.salaryOffered}
              onChange={(e) => setForm({ ...form, salaryOffered: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Application URL</label>
            <input
              type="text"
              placeholder="https://..."
              value={form.applicationUrl}
              onChange={(e) => setForm({ ...form, applicationUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Job Location</label>
            <input
              type="text"
              value={form.jobLocation}
              onChange={(e) => setForm({ ...form, jobLocation: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Communication Channel</label>
            <select
              value={form.communicationChannel}
              onChange={(e) => setForm({ ...form, communicationChannel: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              <option>Official Corporate Portal</option>
              <option>Corporate Email</option>
              <option>Personal Email</option>
              <option>WhatsApp</option>
              <option>Telegram</option>
              <option>Phone Call / SMS</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Registration / Processing Fee Requested
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={form.registrationFee}
              onChange={(e) => setForm({ ...form, registrationFee: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Job Description / Recruitment Message (min 20 chars) *
          </label>
          <textarea
            required
            minLength={20}
            rows={5}
            value={form.jobDescription}
            onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Additional Suspicious Details</label>
          <textarea
            rows={2}
            value={form.additionalDetails}
            onChange={(e) => setForm({ ...form, additionalDetails: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
          />
        </div>

        <div className="pt-2 flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Missing fields are reported separately and never penalized as fraud evidence.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-900 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Running Detection Engine...' : 'Evaluate Job Risk'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AnalysisResultPage({
  report,
  onNavigate,
}: {
  report: AnalysisReport | null;
  onNavigate: (page: PageId) => void;
}) {
  const [bookmarked, setBookmarked] = useState(Boolean(report?.isBookmarked));
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setBookmarked(Boolean(report?.isBookmarked));
  }, [report]);

  if (!report) {
    return (
      <div className="border border-slate-200 rounded-lg p-8 bg-white text-center">
        <p className="text-sm text-slate-600 mb-4">No active analysis selected.</p>
        <button
          type="button"
          onClick={() => onNavigate('analyze')}
          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer"
        >
          Analyze a Job Posting
        </button>
      </div>
    );
  }

  const toggleBookmark = async () => {
    if (!report.historyId) return;
    const res = await apiRequest<{ isBookmarked: boolean }>(`/api/history/${report.historyId}/bookmark`, {
      method: 'PATCH',
    });
    setBookmarked(res.isBookmarked);
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadAuthorizedBlob(`/api/analyses/${report.resultId}/pdf`, `scam-risk-report-${report.resultId}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  const barColor =
    report.riskClassification === 'HIGH_RISK'
      ? 'bg-red-600'
      : report.riskClassification === 'MEDIUM_RISK'
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Assessment #{report.resultId} · {report.submission?.companyName || 'Submitted Posting'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            {report.submission?.jobTitle || 'Job Risk Assessment Report'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {report.historyId && (
            <button
              type="button"
              onClick={toggleBookmark}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border rounded-md transition-colors cursor-pointer ${
                bookmarked
                  ? 'border-blue-800 text-blue-800 bg-blue-50'
                  : 'border-slate-300 text-slate-700 hover:border-slate-400'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              {bookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {downloading ? 'Generating PDF...' : 'Download PDF Report'}
          </button>
        </div>
      </div>

      {/* Score Banner */}
      <div className="border border-slate-200 rounded-lg p-6 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-xs text-slate-500 mb-1">Weighted Risk Score</p>
            <div className="flex items-baseline gap-3">
              <span className="text-4xl font-bold font-mono tabular-nums text-slate-900">{report.riskScore}</span>
              <span className="text-sm text-slate-500 font-mono">/ 100</span>
              <RiskClassificationText classification={report.riskClassification} />
            </div>
          </div>
          <div className="w-full sm:w-64">
            <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
              <div className={`h-full ${barColor}`} style={{ width: `${report.riskScore}%` }} />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              0–29 Low Risk · 30–59 Medium Risk · 60–100 High Risk
            </p>
          </div>
        </div>
        <p className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-700 leading-relaxed">{report.summary}</p>
      </div>

      {/* Detected Indicators */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Detected Warning Signs ({report.indicators.length})
          </h2>
        </div>
        {report.indicators.length === 0 ? (
          <div className="p-6 text-sm text-slate-600">
            No scam indicators were triggered by active detection rules. Continue to verify the opening via the company&apos;s official career website.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {report.indicators.map((ind, idx) => {
              const code = ind.ruleCode || ind.rule_code;
              const title = ind.indicatorTitle || ind.indicator_title;
              const weight = ind.scoreContribution ?? ind.score_contribution;
              const evidence = ind.matchedEvidence || ind.matched_evidence;
              return (
                <div key={`${code}-${idx}`} className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                      {ind.severity} · +{weight} pts
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">
                    {code} · {ind.category}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{ind.explanation}</p>
                  {evidence && (
                    <p className="mt-2 text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-3 py-1.5">
                      Matched Evidence: {evidence}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Missing Info & Recommendations */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Missing Fields (Not Counted as Fraud)
          </h2>
          {report.missingInfo.length === 0 ? (
            <p className="text-sm text-slate-600">All primary verification fields were supplied.</p>
          ) : (
            <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
              {report.missingInfo.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="border border-slate-200 rounded-lg p-6 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Recommended Safety Actions</h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            {report.recommendations.map((rec) => (
              <li key={rec}>{rec}</li>
            ))}
          </ul>
          {report.riskClassification !== 'LOW_RISK' && (
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="mt-4 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
            >
              Report this suspicious posting to administrators
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function DetectionHistoryPage({
  onOpenResult,
  onNavigate,
}: {
  onOpenResult: (resultId: number) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadHistory = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (riskFilter !== 'ALL') params.set('risk', riskFilter);
    if (bookmarkedOnly) params.set('bookmarked', 'true');
    apiRequest<{ items: HistoryItem[] }>(`/api/history?${params.toString()}`)
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadHistory();
  }, [riskFilter, bookmarkedOnly]);

  const handleToggleBookmark = async (historyId: number) => {
    await apiRequest(`/api/history/${historyId}/bookmark`, { method: 'PATCH' });
    loadHistory();
  };

  const handleDelete = async (historyId: number) => {
    await apiRequest(`/api/history/${historyId}`, { method: 'DELETE' });
    loadHistory();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Detection History</h1>
          <p className="text-sm text-slate-600">Search, filter, bookmark, reopen, or export previous job assessments.</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('analyze')}
          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer"
        >
          New Analysis
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search job title, company, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadHistory()}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
          />
        </div>
        <button
          type="button"
          onClick={loadHistory}
          className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
        >
          Search
        </button>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {['ALL', 'LOW_RISK', 'MEDIUM_RISK', 'HIGH_RISK'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setRiskFilter(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                riskFilter === lvl ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl === 'ALL' ? 'All' : lvl.replace('_RISK', '')}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setBookmarkedOnly((prev) => !prev)}
          className={`px-3 py-2 text-xs font-semibold border rounded-md cursor-pointer whitespace-nowrap ${
            bookmarkedOnly ? 'border-blue-800 bg-blue-50 text-blue-800' : 'border-slate-300 text-slate-700'
          }`}
        >
          Bookmarked Only
        </button>
      </div>

      {/* Table */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading analysis history...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">No matching analysis records found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Job Title</th>
                <th className="py-3 px-4 font-semibold">Company</th>
                <th className="py-3 px-4 font-semibold">Classification</th>
                <th className="py-3 px-4 font-semibold text-right">Score</th>
                <th className="py-3 px-4 font-semibold">Analyzed</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item) => (
                <tr key={item.history_id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-slate-900">{item.job_title}</td>
                  <td className="py-3 px-4 text-slate-600">{item.company_name}</td>
                  <td className="py-3 px-4">
                    <RiskClassificationText classification={item.risk_classification} />
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{item.risk_score}/100</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">{item.analyzed_at}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenResult(item.result_id)}
                        title="View Report"
                        className="p-1.5 text-slate-600 hover:text-blue-800 cursor-pointer"
                      >
                        <FileSearch className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(item.history_id)}
                        title="Toggle Bookmark"
                        className={`p-1.5 cursor-pointer ${
                          item.is_bookmarked ? 'text-blue-800' : 'text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.history_id)}
                        title="Delete History Item"
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
