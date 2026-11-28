import type { ReactNode } from 'react';
import { Briefcase, Compass, MailCheck, Sparkles } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

const highlights = [
  {
    icon: Sparkles,
    title: 'AI Resume & Role Matching',
    desc: 'Instant skill extraction, compatibility scoring, and 7-day learning roadmaps.',
  },
  {
    icon: Briefcase,
    title: 'Unified Application Pipeline',
    desc: 'Track applications, follow-up dates, and tailored interview preparation in one place.',
  },
  {
    icon: MailCheck,
    title: 'Smart Email Triage & Desk',
    desc: 'Automatic replies for routine queries and priority escalation for interview calls.',
  },
];

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F4F6FA]">
      <div className="hidden lg:flex flex-col justify-between bg-[#090F1E] text-white p-12 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[#0D9488]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-[#0D9488]/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D9488] text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </span>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">CareerPilot</span>
            <p className="text-xs text-slate-400">Smart Career &amp; Application Workspace</p>
          </div>
        </div>

        <div className="relative max-w-md space-y-8">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-white leading-snug">
              Every job search milestone, organized with clarity.
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Analyze resumes, discover live roles across industries, prepare for interviews, and manage recruiter emails from a single workspace.
            </p>
          </div>

          <div className="space-y-4">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.04] p-4"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0D9488]/20 text-[#2DD4BF]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          CareerPilot AI Platform
        </p>
      </div>

      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-7">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D9488] text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </span>
            <span className="text-xl font-semibold tracking-tight text-slate-900">CareerPilot</span>
          </div>

          <div className="mb-6 text-center lg:text-left">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
