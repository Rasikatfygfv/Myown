import { useEffect, useState } from 'react';
import { ArrowRight, Download, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api.ts';
import type { AuthUser, PageId } from '../types.ts';

interface PublicStats {
  totalAnalyses: number;
  lowRiskCount: number;
  mediumRiskCount: number;
  highRiskCount: number;
  verifiedCompanies: number;
  flaggedCompanies: number;
  topIndicators: Array<{ title: string; category: string; count: number }>;
}

export function LandingPage({
  user,
  onNavigate,
}: {
  user: AuthUser | null;
  onNavigate: (page: PageId) => void;
}) {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  useEffect(() => {
    apiRequest<PublicStats>('/api/public/stats').then(setStats).catch(() => {});
  }, []);

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
        <div className="grid lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-800 tracking-wide mb-3">
              Fake Job &amp; Recruitment Scam Detection Portal
            </p>
            <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] mb-5">
              Verify suspicious job offers before sharing money or credentials
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Evaluate job descriptions, recruiter email domains, compensation promises, and application links through a transparent 12-rule scoring engine. Outputs provide explainable risk assessments for screening, not definitive legal verification.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(user ? 'analyze' : 'register')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? 'Analyze a Job Posting' : 'Create Free Account'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('companies')}
                className="px-5 py-3 text-sm font-semibold text-slate-700 border border-slate-300 hover:border-slate-400 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check Company Registry
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_scam_shield_1796740226827.jpg"
                  alt="Isometric cybersecurity prism inspecting an employment offer document"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-slate-900 text-white">
                  <ShieldCheck className="w-12 h-12 text-blue-400 mb-3" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-200">12-Rule Explainable Recruitment Screening</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4-column live KPI strip below hero */}
        <div className="mt-14 pt-10 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="text-xs text-slate-500 mb-1">Total Job Analyses</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {stats ? stats.totalAnalyses : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">High-Risk Postings Flagged</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-red-700">
              {stats ? stats.highRiskCount : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Verified Corporate Domains</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-emerald-700">
              {stats ? stats.verifiedCompanies : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Flagged Scam Entities</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {stats ? stats.flaggedCompanies : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="bg-slate-50 border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 mb-3">
              Transparent rule inspection built for students and job seekers
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every evaluation separates missing fields from verified fraud evidence, assigns weighted rule contributions from 0 to 100, and produces downloadable PDF reports.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <p className="text-xs font-mono text-blue-800 mb-2">01 · Rule Engine</p>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">12 Weighted Risk Checks</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Detects registration fees, OTP/bank PIN requests, instant no-interview offers, free webmail domains, shortened links, and work-from-home advance deposits.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <p className="text-xs font-mono text-blue-800 mb-2">02 · Entity Registry</p>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">Company &amp; Recruiter Lookup</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Cross-checks claimed employers and recruiter emails against verified corporate domains and administrator-reviewed scam reports.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <p className="text-xs font-mono text-blue-800 mb-2">03 · Evidence &amp; PDF</p>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">Reporting &amp; Audit Exports</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Upload supporting screenshots securely, track moderation outcomes, bookmark analyses, and download formatted PDF risk assessment reports.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Top Indicators & Project Download */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 mb-4">
              Most Frequently Detected Scam Indicators
            </h2>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Indicator</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold text-right">Detections</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {stats && stats.topIndicators.length > 0 ? (
                    stats.topIndicators.map((ind) => (
                      <tr key={ind.title} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">{ind.title}</td>
                        <td className="py-3 px-4 text-slate-600">{ind.category}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {ind.count}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-6 px-4 text-center text-slate-500">
                        Loading indicator breakdown...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 text-white rounded-lg p-8">
            <h2 className="text-xl font-bold mb-3">Complete Engineering Project Bundle</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Download the complete Java 17, Spring Boot 3, Spring Security, Spring Data JPA, MySQL, Maven, and Bootstrap 5 source repository—including SQL schemas, JUnit 5 tests, API documentation, and the project report.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="/api/download-project-zip"
                download="FakeJobScamDetectionPortal-JavaSpringBoot.zip"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Download Java Spring Boot (.zip)
              </a>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="px-4 py-2.5 text-xs font-semibold border border-slate-600 text-slate-200 hover:border-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Read Architecture
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function AboutProjectPage({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      <div className="grid lg:grid-cols-12 gap-10 items-start mb-14">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium text-blue-800 mb-2">System Architecture &amp; Methodology</p>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            Fake Job &amp; Recruitment Scam Detection Portal
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Designed as an engineering cybersecurity micro-project, this platform helps students and job seekers evaluate recruitment advertisements before paying registration fees or disclosing sensitive personal data.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            The system uses a deterministic, configurable weighted scoring engine rather than opaque heuristics. Every rule matches concrete evidence—such as fee requests, OTP solicitation, free webmail usage, lookalike domains, or confirmed threat registry hits—and strictly separates missing fields from verified fraud evidence.
          </p>
          <div className="p-4 border border-slate-200 bg-slate-50 rounded-md text-xs text-slate-700 leading-relaxed mb-6">
            <strong>Disclaimer:</strong> All scores (0–100) and classifications (Low Risk, Medium Risk, High Risk) represent automated risk assessments for awareness and screening. They do not constitute legal verification of any employer.
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="/api/download-project-zip"
              download="FakeJobScamDetectionPortal-JavaSpringBoot.zip"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download Java Spring Boot Project (.zip)
            </a>
            <button
              type="button"
              onClick={() => onNavigate('analyze')}
              className="px-5 py-2.5 text-xs font-semibold text-slate-800 border border-slate-300 hover:border-slate-400 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Try Job Analyzer
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
            {!imgError ? (
              <img
                src="/src/assets/images/about_verification_engine_1796740227394.jpg"
                alt="Modular rule inspection engine isometric illustration"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-auto object-cover"
              />
            ) : (
              <div className="p-10 text-center text-sm text-slate-600">Modular 12-Rule Inspection Architecture</div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-10 grid md:grid-cols-3 gap-8">
        <div>
          <h2 className="text-base font-bold text-slate-900 mb-2">Low Risk (0–29)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Potentially legitimate job posting. Few or zero warning rules triggered; confirm the opening on the employer&apos;s official career site.
          </p>
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 mb-2">Medium Risk (30–59)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Suspicious job posting. Exhibits warning signs such as free webmail contacts, shortened URLs, or high urgency pressure.
          </p>
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 mb-2">High Risk (60–100)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Potentially fraudulent posting. Strong indicators such as upfront registration fees, OTP/bank PIN requests, or flagged entity matches.
          </p>
        </div>
      </div>
    </div>
  );
}
