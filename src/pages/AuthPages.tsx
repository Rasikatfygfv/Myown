import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, setAuthToken } from '../api.ts';
import type { AuthUser, PageId } from '../types.ts';

interface AuthPayload {
  token: string;
  user: AuthUser;
}

export function RegisterPage({
  onAuthSuccess,
  onNavigate,
}: {
  onAuthSuccess: (user: AuthUser) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [institutionOrOrg, setInstitutionOrOrg] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const prefillStudentDetails = () => {
    const suffix = Math.floor(100 + Math.random() * 900);
    setFullName('Aarav Deshmukh');
    setEmail(`aarav.student${suffix}@college.edu`);
    setPhone('+91-9822011445');
    setInstitutionOrOrg('Department of Computer Engineering');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<AuthPayload>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, institutionOrOrg, password }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-14">
      <div className="border border-slate-200 rounded-lg p-8 bg-white">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create Account</h1>
            <p className="text-sm text-slate-600 mt-1">Register to analyze postings, save reports, and submit scam alerts.</p>
          </div>
          <button
            type="button"
            onClick={prefillStudentDetails}
            className="text-xs font-medium text-blue-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Fill Sample Profile
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">College / Organization</label>
              <input
                type="text"
                value={institutionOrOrg}
                onChange={(e) => setInstitutionOrOrg(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 8 characters) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-900 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Register'}
          </button>
        </form>

        <p className="mt-5 text-xs text-slate-600 text-center">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="font-semibold text-blue-800 hover:underline cursor-pointer"
          >
            Sign in here
          </button>
        </p>
      </div>
    </div>
  );
}

export function LoginPage({
  onAuthSuccess,
  onNavigate,
}: {
  onAuthSuccess: (user: AuthUser) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // First-run Administrator setup state when no admin exists yet
  const [adminStatus, setAdminStatus] = useState<{
    hasAdminAccount: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);
  const [showAdminBootstrap, setShowAdminBootstrap] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  useEffect(() => {
    apiRequest<{ hasAdminAccount: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<AuthPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<AuthPayload>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({
          fullName: adminName,
          email: adminEmail,
          password: adminPassword,
          passcode: adminPasscode,
        }),
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-14">
      <div className="border border-slate-200 rounded-lg p-8 bg-white">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-1">
          {showAdminBootstrap ? 'First-Run Administrator Setup' : 'Sign In'}
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          {showAdminBootstrap
            ? 'Claim the initial administrator account for this portal. This setup locks automatically once created.'
            : 'Access your personal risk dashboard, analysis history, or administrator console.'}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800" role="alert">
            {error}
          </div>
        )}

        {!showAdminBootstrap ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-900 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleBootstrapAdmin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Name *</label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Email *</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Choose Administrator Password (min 8 chars) *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
            {adminStatus?.envPasscodeConfigured && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Setup Passcode *</label>
                <input
                  type="password"
                  required
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-950 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
            >
              {loading ? 'Configuring Administrator...' : 'Claim Administrator Account'}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="font-semibold text-blue-800 hover:underline cursor-pointer"
          >
            New user? Register account
          </button>

          {adminStatus && !adminStatus.hasAdminAccount && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setShowAdminBootstrap((prev) => !prev);
              }}
              className="font-semibold text-slate-800 hover:underline cursor-pointer"
            >
              {showAdminBootstrap ? 'Back to Sign In' : 'First-Run Admin Setup'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
