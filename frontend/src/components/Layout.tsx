import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Radio,
  Target,
  Trophy,
  MessageSquare,
  Sparkles,
  ShieldCheck,
  UserCircle,
  LogOut,
  LogIn,
  Menu,
  X,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { teamCode } from '../lib/format';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/match/demo', label: 'Live Match Centre', icon: Radio },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/chat', label: 'Fan Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask the Match AI', icon: Sparkles },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, logout } = useAuth();
  const { match, connectionState } = useMatch();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const connectionBadge = () => {
    if (connectionState === 'connected') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
          <Wifi className="h-3 w-3" />
          Live Sync
        </span>
      );
    }
    if (connectionState === 'reconnecting' || connectionState === 'connecting') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
          <RefreshCw className="h-3 w-3 animate-spin" />
          {connectionState === 'connecting' ? 'Connecting' : 'Reconnecting'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300">
        <WifiOff className="h-3 w-3" />
        Offline
      </span>
    );
  };

  const renderSidebarLinks = (onClick?: () => void) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Main navigation">
      <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        Match Centre
      </div>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                : 'text-slate-300 hover:bg-[#131d31] hover:text-white'
            }`
          }
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span>{label}</span>
        </NavLink>
      ))}

      <div className="mt-5 px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        Account
      </div>
      {user ? (
        <>
          <NavLink
            to="/profile"
            onClick={onClick}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                  : 'text-slate-300 hover:bg-[#131d31] hover:text-white'
              }`
            }
          >
            <UserCircle className="h-4 w-4 shrink-0" />
            <span>Profile</span>
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              onClick={onClick}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                    : 'text-slate-300 hover:bg-[#131d31] hover:text-white'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Console</span>
            </NavLink>
          )}
        </>
      ) : (
        <>
          <NavLink
            to="/login"
            onClick={onClick}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-[#131d31] hover:text-white"
          >
            <LogIn className="h-4 w-4 shrink-0" />
            <span>Sign In</span>
          </NavLink>
          <NavLink
            to="/signup"
            onClick={onClick}
            className="mt-1 flex items-center justify-center rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Create Fan Account
          </NavLink>
        </>
      )}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#060a12] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#172236] bg-[#0a101d] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#172236] px-5">
          <Link to="/" className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-emerald-400">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <Radio className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-extrabold tracking-tight text-white">
                KRIKBUZZ <span className="text-emerald-400">LIVE</span>
              </div>
              <div className="text-[10px] font-medium text-slate-400">AI Match Centre</div>
            </div>
          </Link>
        </div>

        {renderSidebarLinks()}

        {user && (
          <div className="border-t border-[#172236] p-3">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0f172a] px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-emerald-400">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#1b2840] bg-[#0a101d]">
            <div className="flex h-16 items-center justify-between border-b border-[#172236] px-5">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="text-sm font-extrabold tracking-tight text-white"
              >
                KRIKBUZZ <span className="text-emerald-400">LIVE</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks(() => setMobileOpen(false))}
            {user && (
              <div className="border-t border-[#172236] p-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out ({user.name})
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#172236] bg-[#080d18]/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-[#1d2b44] bg-[#0f172a] p-2 text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {match && (
              <Link
                to="/match/demo"
                className="hidden items-center gap-2.5 rounded-full border border-[#1d2b44] bg-[#0e1626] px-3 py-1.5 text-xs transition-colors hover:border-emerald-500/40 sm:inline-flex"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-live-dot" />
                <span className="font-semibold text-white">
                  {teamCode(match.active.battingTeam)} {match.active.runs}/{match.active.wickets}
                </span>
                <span className="tabular-nums text-slate-400">({match.active.overs} ov)</span>
                <span className="hidden text-slate-600 md:inline">•</span>
                <span className="hidden tabular-nums text-slate-300 md:inline">
                  CRR {match.active.runRate.toFixed(2)}
                </span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {connectionBadge()}
            {!user ? (
              <Link
                to="/login"
                className="rounded-lg border border-[#243450] bg-[#101828] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-white"
              >
                Sign In
              </Link>
            ) : (
              <Link
                to="/profile"
                className="hidden items-center gap-2 rounded-lg border border-[#243450] bg-[#101828] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-emerald-500/40 sm:inline-flex"
              >
                <UserCircle className="h-3.5 w-3.5 text-emerald-400" />
                <span className="max-w-[120px] truncate">{user.name}</span>
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
