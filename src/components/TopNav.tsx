import type { AuthUser, PageId } from '../types.ts';

interface TopNavProps {
  currentPage: PageId;
  user: AuthUser | null;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
}

export function TopNav({ currentPage, user, onNavigate, onLogout }: TopNavProps) {
  const linkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
      active
        ? 'text-slate-900 border-blue-800'
        : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 rounded-sm"
        >
          VeriJob Shield
        </button>

        {/* Zone 2: 4–5 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          <button type="button" onClick={() => onNavigate('landing')} className={linkClass(currentPage === 'landing')}>
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate(user ? 'analyze' : 'login')}
            className={linkClass(currentPage === 'analyze')}
          >
            Analyze Job
          </button>
          <button
            type="button"
            onClick={() => onNavigate('companies')}
            className={linkClass(currentPage === 'companies')}
          >
            Companies
          </button>
          <button type="button" onClick={() => onNavigate('about')} className={linkClass(currentPage === 'about')}>
            About Project
          </button>
          {user && (
            <button
              type="button"
              onClick={() => onNavigate(user.role === 'ROLE_ADMIN' ? 'admin-dashboard' : 'dashboard')}
              className={linkClass(
                currentPage === 'dashboard' || currentPage.startsWith('admin-')
              )}
            >
              {user.role === 'ROLE_ADMIN' ? 'Admin Console' : 'Dashboard'}
            </button>
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
