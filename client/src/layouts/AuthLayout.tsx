import type { ReactNode } from 'react';
import { Briefcase, Compass, MailCheck, Sparkles, TrendingUp } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

const highlights = [
  {
    icon: Sparkles,
    title: 'AI Resume & Role Matching',
    desc: 'Instant skill extraction, compatibility scoring, and 7-day learning roadmaps powered by cutting-edge AI.',
    color: 'from-violet-500/20 to-purple-500/10 border-violet-500/20',
    iconColor: 'text-violet-400',
  },
  {
    icon: Briefcase,
    title: 'Unified Application Pipeline',
    desc: 'Track applications, follow-up dates, and tailored interview preparation in one sleek workspace.',
    color: 'from-blue-500/20 to-cyan-500/10 border-blue-500/20',
    iconColor: 'text-blue-400',
  },
  {
    icon: MailCheck,
    title: 'Smart Email Triage & Desk',
    desc: 'Automatic replies for routine queries and priority escalation for interview calls.',
    color: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/20',
    iconColor: 'text-emerald-400',
  },
  {
    icon: TrendingUp,
    title: 'Real-time Job Discovery',
    desc: 'Live job listings from top providers, filtered to your skills and preferences instantly.',
    color: 'from-amber-500/20 to-orange-500/10 border-amber-500/20',
    iconColor: 'text-amber-400',
  },
];

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2" style={{ background: '#0A0F1E' }}>
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden border-r border-white/[0.06]">
        {/* Animated background blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full blur-3xl opacity-30"
          style={{ background: 'radial-gradient(circle, #6C63FF, transparent)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full blur-3xl opacity-20"
          style={{ background: 'radial-gradient(circle, #A78BFA, transparent)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full blur-3xl opacity-10"
          style={{ background: 'radial-gradient(circle, #F472B6, transparent)' }}
        />

        {/* Grid pattern overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl"
            style={{ background: 'linear-gradient(135deg,#6C63FF,#A78BFA)', boxShadow: '0 8px 24px rgba(108,99,255,0.5)' }}
          >
            <Compass className="h-5.5 w-5.5 text-white" />
          </span>
          <div>
            <span className="text-xl font-bold tracking-tight text-white block">CareerPilot</span>
            <p className="text-xs text-slate-500">AI Career Platform</p>
          </div>
        </div>

        {/* Hero text */}
        <div className="relative space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3.5 py-1.5 mb-6">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              <span className="text-xs font-medium text-violet-300">Powered by Advanced AI</span>
            </div>
            <h2 className="text-4xl font-bold tracking-tight text-white leading-tight">
              Every job search milestone,{' '}
              <span style={{
                background: 'linear-gradient(135deg, #A78BFA, #F472B6)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}>
                organized with clarity.
              </span>
            </h2>
            <p className="mt-4 text-base text-slate-400 leading-relaxed max-w-sm">
              Analyze resumes, discover live roles, prepare for interviews, and manage recruiter emails — all in one intelligent workspace.
            </p>
          </div>

          {/* Feature cards */}
          <div className="grid grid-cols-2 gap-3">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`flex flex-col gap-2.5 rounded-2xl border bg-gradient-to-br p-4 ${item.color}`}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl bg-white/8 ${item.iconColor}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white leading-tight">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative text-xs text-slate-600">
          © 2025 CareerPilot AI Platform · Built with AI & ❤️
        </p>
      </div>

      {/* Right: form panel */}
      <div className="flex flex-col items-center justify-center px-6 py-10 sm:px-10" style={{ background: 'linear-gradient(180deg,#0D1326,#0A0F1E)' }}>
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center justify-center gap-3 mb-8">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ background: 'linear-gradient(135deg,#6C63FF,#A78BFA)', boxShadow: '0 6px 18px rgba(108,99,255,0.45)' }}
            >
              <Compass className="h-5 w-5 text-white" />
            </span>
            <span className="text-2xl font-bold text-white">CareerPilot</span>
          </div>

          {/* Title */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white tracking-tight">{title}</h1>
            <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
