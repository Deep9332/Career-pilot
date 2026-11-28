import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Compass,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquareCode,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

const userNavItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/profile', label: 'My Profile', icon: User },
  { to: '/resume-analyzer', label: 'Resume Analyzer', icon: FileText },
  { to: '/jobs', label: 'Find Jobs', icon: Search },
  { to: '/applications', label: 'My Applications', icon: Briefcase },
  { to: '/interview-prep', label: 'Interview Prep', icon: MessageSquareCode },
  { to: '/inbox', label: 'Email Inbox', icon: Inbox },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const adminNavItems = [
  { to: '/admin', label: 'Admin Panel', icon: ShieldCheck },
  { to: '/admin?tab=emails', label: 'Email Desk', icon: Mail },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const routeTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/profile': 'My Profile',
  '/resume-analyzer': 'Resume Analyzer',
  '/jobs': 'Find Jobs',
  '/applications': 'My Applications',
  '/interview-prep': 'Interview Preparation',
  '/inbox': 'Email Inbox',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
  '/admin': 'Platform Admin',
};

export function AppShell() {
  const { user, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageTitle = routeTitles[location.pathname] ?? 'CareerPilot';
  const initials = (user?.name || 'CP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#090F1E] text-slate-200">
      <div>
        <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0D9488] text-white shadow-xs">
              <Compass className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <span className="font-semibold text-white tracking-tight block text-sm">CareerPilot</span>
              <span className="text-[10px] text-slate-400">
                {isAdmin ? 'Admin Console' : 'Career Workspace'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {isAdmin ? (
            <>
              <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-slate-400">
                Administration
              </p>
              {adminNavItems.map((item) => {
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
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      activeMatch
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </>
          ) : (
            <>
              <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-slate-400">Workspace</p>
              {userNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </>
          )}
        </nav>
      </div>

      <div className="p-3 border-t border-white/10">
        <div className="mb-3 flex items-center gap-2.5 rounded-lg bg-white/5 px-2.5 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-xs font-semibold text-white">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full border-white/15 bg-transparent text-slate-200 hover:bg-white/10 hover:text-white"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/80 bg-[#090F1E]">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-full bg-[#090F1E] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 bg-white/85 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden rounded-md p-2 text-slate-600 hover:bg-slate-100"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="text-sm font-semibold text-slate-900">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant={isAdmin ? 'teal' : 'neutral'}>{user?.role}</Badge>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
