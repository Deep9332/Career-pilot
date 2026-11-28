import type { ReactNode } from 'react';
import { Briefcase, Compass, MailCheck, Sparkles, TrendingUp } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

const featureBadges = [
  { icon: Sparkles, label: 'AI Resume Analyzer' },
  { icon: TrendingUp, label: 'Smart Job Matching' },
  { icon: Briefcase, label: 'Application Tracker' },
  { icon: MailCheck, label: 'Email Desk & Triage' },
];

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div
      className="min-h-screen flex flex-col justify-between items-center px-4 py-8 sm:py-12 relative overflow-hidden"
      style={{ background: 'linear-gradient(180deg, #0A0F1E 0%, #0D1326 100%)' }}
    >
      {/* Ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[500px] w-[600px] rounded-full blur-3xl opacity-20"
        style={{ background: 'radial-gradient(circle, #6C63FF 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/4 h-80 w-80 rounded-full blur-3xl opacity-15"
        style={{ background: 'radial-gradient(circle, #A78BFA 0%, transparent 70%)' }}
      />

      {/* Grid pattern overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Top Header Logo */}
      <div className="relative z-10 flex flex-col items-center text-center mb-6">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg"
            style={{
              background: 'linear-gradient(135deg,#6C63FF,#A78BFA)',
              boxShadow: '0 8px 24px rgba(108,99,255,0.4)',
            }}
          >
            <Compass className="h-6 w-6" />
          </span>
          <div className="text-left">
            <span className="text-xl font-bold tracking-tight text-white block">CareerPilot</span>
            <span className="text-xs text-violet-400 font-medium">Smart Career &amp; AI Platform</span>
          </div>
        </div>
      </div>

      {/* Centered Auth Card */}
      <div className="relative z-10 w-full max-w-md my-auto">
        <div
          className="rounded-3xl p-7 sm:p-8 border border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.5)]"
          style={{
            background: 'rgba(19, 28, 46, 0.75)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
            <p className="mt-1.5 text-xs text-slate-400">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>

      {/* Feature Badges Footer (Moved from the left column to an unobtrusive footer) */}
      <div className="relative z-10 mt-8 flex flex-col items-center gap-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg">
          {featureBadges.map((badge) => {
            const Icon = badge.icon;
            return (
              <span
                key={badge.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-slate-400 font-medium hover:text-slate-200 transition-colors"
              >
                <Icon className="h-3 w-3 text-violet-400" />
                {badge.label}
              </span>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-600">
          © {new Date().getFullYear()} CareerPilot AI Platform · Secure &amp; Automated
        </p>
      </div>
    </div>
  );
}
