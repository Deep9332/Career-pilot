import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Building2,
  Compass,
  FileText,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquareCode,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

const userNavItems = [
  { to: '/dashboard',         label: 'Dashboard',        icon: LayoutDashboard },
  { to: '/profile',           label: 'My Profile',       icon: User },
  { to: '/resume-analyzer',   label: 'Resume Analyzer',  icon: FileText },
  { to: '/jobs',              label: 'Find Jobs',        icon: Search },
  { to: '/applications',      label: 'My Applications',  icon: Briefcase },
  { to: '/interview-prep',    label: 'Interview Prep',   icon: MessageSquareCode },
  { to: '/salary-negotiator', label: 'Salary & Offer Lab', icon: IndianRupee },
  { to: '/inbox',             label: 'Email Inbox',      icon: Inbox },
  { to: '/notifications',     label: 'Notifications',    icon: Bell },
  { to: '/settings',          label: 'Settings',         icon: Settings },
];

const recruiterNavItems = [
  { to: '/recruiter',         label: 'Recruiter Portal', icon: Building2 },
  { to: '/jobs',              label: 'Browse Jobs',      icon: Search },
  { to: '/notifications',     label: 'Notifications',    icon: Bell },
  { to: '/settings',          label: 'Settings',         icon: Settings },
];

const adminNavItems = [
  { to: '/admin',             label: 'Admin Panel',      icon: ShieldCheck },
  { to: '/recruiter',         label: 'Recruiter ATS',    icon: Building2 },
  { to: '/admin?tab=emails',  label: 'Email Desk',       icon: Mail },
  { to: '/notifications',     label: 'Notifications',    icon: Bell },
  { to: '/settings',          label: 'Settings',         icon: Settings },
];

const routeTitles: Record<string, string> = {
  '/dashboard':         'Dashboard',
  '/profile':           'My Profile',
  '/resume-analyzer':   'Resume Analyzer',
  '/jobs':              'Find Jobs',
  '/applications':      'My Applications',
  '/interview-prep':    'Interview Preparation',
  '/salary-negotiator': 'Salary & Offer Lab',
  '/inbox':             'Email Inbox',
  '/notifications':     'Notifications',
  '/settings':          'Settings',
  '/recruiter':         'Recruiter Portal',
  '/admin':             'Platform Admin',
};

export function AppShell() {
  const { user, isAdmin, isRecruiter, signOut } = useAuth();
  const { isLight, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user?.image]);

  const pageTitle = routeTitles[location.pathname] ?? 'CareerPilot';
  const initials = (user?.name || 'CP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const avatarNode =
    user?.image && !avatarLoadError ? (
      <img
        src={user.image}
        alt={user.name || 'User avatar'}
        referrerPolicy="no-referrer"
        onError={() => setAvatarLoadError(true)}
        className="h-8 w-8 shrink-0 rounded-full object-cover border border-white/15"
      />
    ) : (
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white theme-keep-white"
        style={{ background: 'linear-gradient(135deg,#2563EB,#0EA5E9)' }}
      >
        {initials}
      </span>
    );

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#0E1117]">
      {/* Logo */}
      <div>
        <div className="flex items-center justify-between px-5 h-16 border-b border-white/[0.07]">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl theme-keep-white"
              style={{ background: 'linear-gradient(135deg,#2563EB,#0EA5E9)', boxShadow: '0 4px 14px rgba(37,99,235,0.35)' }}
            >
              <Compass className="h-4.5 w-4.5 text-white" />
            </span>
            <div className="leading-tight">
              <span className="font-semibold text-white tracking-tight block text-sm">CareerPilot</span>
              <span className="text-[10px] text-slate-500">
                {isAdmin ? 'Admin Console' : isRecruiter ? 'Employer ATS' : 'AI Workspace'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-white/8 hover:text-white transition-colors"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* AI Pro badge */}
        <div className="mx-4 mt-4 mb-2">
          <div
            className="flex items-center gap-2 rounded-xl px-3 py-2.5"
            style={{ background: 'linear-gradient(135deg,rgba(37,99,235,0.16),rgba(16,185,129,0.08))', border: '1px solid rgba(59,130,246,0.22)' }}
          >
            <Zap className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-xs font-medium text-sky-300">AI-Powered Platform</span>
          </div>
        </div>

        {/* Nav items */}
        <nav className="px-3 pb-3 space-y-0.5">
          <p className="px-3 pb-1.5 pt-3 text-[10px] font-semibold text-slate-500 uppercase tracking-widest">
            {isAdmin ? 'Administration' : isRecruiter ? 'Employer Portal' : 'Workspace'}
          </p>
          {(isAdmin ? adminNavItems : isRecruiter ? recruiterNavItems : userNavItems).map((item) => {
            const Icon = item.icon;
            const activeMatch = item.to.includes('?tab=emails')
              ? location.pathname === '/admin' && location.search.includes('tab=emails')
              : item.to === '/admin'
                ? location.pathname === '/admin' && !location.search.includes('tab=emails')
                : location.pathname === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  activeMatch
                    ? 'bg-blue-500/15 text-white border border-blue-500/25 shadow-[0_0_12px_rgba(37,99,235,0.14)]'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 border border-transparent'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', activeMatch ? 'text-blue-400' : 'text-slate-500')} />
                <span>{item.label}</span>
                {activeMatch && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.8)]" />
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* User profile bottom */}
      <div className="p-3 border-t border-white/[0.07]">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/4 px-3 py-2.5">
          {avatarNode}
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex overflow-x-hidden bg-[#090B10]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-white/[0.06]">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-full h-full shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 border-b border-white/[0.06] bg-[#090B10]/90 backdrop-blur-xl px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="lg:hidden rounded-xl p-2 text-slate-500 hover:bg-white/8 hover:text-white transition-colors"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">{pageTitle}</h2>
              <p className="text-xs text-slate-600 hidden sm:block">CareerPilot AI Platform</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={isLight ? 'Switch to Night Mode' : 'Switch to Day Mode'}
              title={isLight ? 'Switch to Night Mode' : 'Switch to Day Mode'}
              className="gap-1.5 px-2.5"
            >
              {isLight ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-blue-600" />
                  <span className="hidden sm:inline">Night</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Day</span>
                </>
              )}
            </Button>
            <Badge variant={isAdmin ? 'violet' : 'neutral'}>{user?.role}</Badge>
            {avatarNode}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 min-w-0 p-4 sm:p-8">
          <div className="mx-auto w-full max-w-6xl min-w-0 animate-fadeInUp">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
