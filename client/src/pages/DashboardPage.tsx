import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import type { DashboardResponse } from '@/types';

const kpiConfig = [
  { key: 'totalJobs',           label: 'Jobs Found',    icon: Search,       gradient: 'from-violet-500/20 to-purple-500/10', iconBg: 'bg-violet-500/15', iconColor: 'text-violet-400' },
  { key: 'matchingJobs',        label: 'AI Matches',    icon: Sparkles,     gradient: 'from-blue-500/20 to-cyan-500/10',    iconBg: 'bg-blue-500/15',   iconColor: 'text-blue-400' },
  { key: 'totalApplications',   label: 'Applications',  icon: Briefcase,    gradient: 'from-indigo-500/20 to-blue-500/10', iconBg: 'bg-indigo-500/15', iconColor: 'text-indigo-400' },
  { key: 'interviewsScheduled', label: 'Interviews',    icon: Calendar,     gradient: 'from-amber-500/20 to-orange-500/10',iconBg: 'bg-amber-500/15',  iconColor: 'text-amber-400' },
  { key: 'selectedCount',       label: 'Selected',      icon: CheckCircle2, gradient: 'from-emerald-500/20 to-teal-500/10',iconBg: 'bg-emerald-500/15',iconColor: 'text-emerald-400' },
  { key: 'rejectedCount',       label: 'Rejected',      icon: XCircle,      gradient: 'from-rose-500/20 to-red-500/10',    iconBg: 'bg-rose-500/15',   iconColor: 'text-rose-400' },
];

export function DashboardPage() {
  const { user, isAdmin } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await api.get<DashboardResponse>('/api/dashboard');
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
        <span className="text-sm">Loading dashboard analytics...</span>
      </div>
    );
  }

  if (error || !data) {
    return <Alert variant="error">{getErrorMessage(error, 'Unable to load dashboard.')}</Alert>;
  }

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div
        className="relative rounded-3xl overflow-hidden p-8 sm:p-10"
        style={{
          background: 'linear-gradient(135deg, #0D1326 0%, #111827 50%, #0F172A 100%)',
          border: '1px solid rgba(108,99,255,0.2)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)',
        }}
      >
        {/* Glow blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full blur-3xl opacity-25"
          style={{ background: 'radial-gradient(circle, #6C63FF, transparent)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 left-1/3 h-48 w-48 rounded-full blur-3xl opacity-15"
          style={{ background: 'radial-gradient(circle, #A78BFA, transparent)' }}
        />

        {/* Grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 mb-4">
              <TrendingUp className="h-3 w-3 text-violet-400" />
              <span className="text-xs font-medium text-violet-300">Career Overview</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Welcome back, <span style={{ background: 'linear-gradient(135deg,#A78BFA,#F472B6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>{user?.name}</span> 👋
            </h1>
            <p className="mt-2 text-sm text-slate-400 max-w-md">
              Track your job discovery, application pipeline, and upcoming interview reminders — all powered by AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/jobs">
              <Button size="sm">
                <Search className="h-4 w-4" /> Find Jobs
              </Button>
            </Link>
            <Link to="/resume-analyzer">
              <Button variant="outline" size="sm">
                <Sparkles className="h-4 w-4" /> Resume AI
              </Button>
            </Link>
            {isAdmin && (
              <Link to="/admin">
                <Button variant="secondary" size="sm">
                  <ShieldCheck className="h-4 w-4" /> Admin Panel
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {kpiConfig.map((item) => {
          const Icon = item.icon;
          const value = data.kpis[item.key as keyof typeof data.kpis];
          return (
            <div
              key={item.key}
              className={`relative rounded-2xl bg-gradient-to-br ${item.gradient} border border-white/[0.07] p-5 hover:border-white/[0.14] transition-all duration-200 hover:-translate-y-0.5`}
              style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.3)' }}
            >
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.iconBg} mb-3`}>
                <Icon className={`h-4 w-4 ${item.iconColor}`} />
              </div>
              <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
              <p className="mt-1 text-xs text-slate-400 font-medium">{item.label}</p>
            </div>
          );
        })}
      </div>

      {/* Readiness & Skill-Matched Jobs Row */}
      {data.profileReadiness && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 border-violet-500/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <UserCheck className="h-4 w-4 text-violet-400" />
                  Career Profile Readiness
                </CardTitle>
                <Badge variant="violet">{data.profileReadiness.score}% Ready</Badge>
              </div>
              <CardDescription>
                Upload your resume once to auto-fill skills and unlock job matches.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${data.profileReadiness.score}%`,
                    background: 'linear-gradient(90deg, #6C63FF, #34D399)',
                  }}
                />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <span className="text-slate-300">Account &amp; Identity</span>
                  <Badge variant={data.profileReadiness.googleConnected ? 'emerald' : 'neutral'}>
                    {data.profileReadiness.googleConnected ? 'Google Linked' : 'Active'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <span className="text-slate-300 truncate pr-2">
                    {data.profileReadiness.activeResumeName
                      ? `Resume: ${data.profileReadiness.activeResumeName}`
                      : 'PDF Resume'}
                  </span>
                  <Link to="/resume-analyzer">
                    <Badge variant={data.profileReadiness.hasResume ? 'emerald' : 'amber'}>
                      {data.profileReadiness.hasResume ? 'Uploaded' : 'Upload →'}
                    </Badge>
                  </Link>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <span className="text-slate-300">Synced Skills</span>
                  <Link to="/profile">
                    <Badge variant={data.profileReadiness.skillsCount > 0 ? 'emerald' : 'amber'}>
                      {data.profileReadiness.skillsCount} Skills
                    </Badge>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  Top Skill-Matched Jobs
                </CardTitle>
                <CardDescription>
                  Ranked automatically from your resume and profile skills.
                </CardDescription>
              </div>
              <Link
                to="/jobs"
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-300 transition-colors"
              >
                Explore all <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {!data.recommendedJobs || data.recommendedJobs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center space-y-3">
                  <FileText className="mx-auto h-6 w-6 text-violet-400" />
                  <p className="text-xs text-slate-400">
                    Upload your PDF resume or add skills in My Profile to see personalized job matches here.
                  </p>
                  <Link to="/resume-analyzer">
                    <Button size="sm" variant="secondary">
                      Upload Resume →
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.recommendedJobs.map((job) => (
                    <Link
                      key={job.id}
                      to={`/jobs/${job.id}`}
                      className="block rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5 hover:border-violet-500/35 hover:bg-white/[0.04] transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-white line-clamp-1">{job.title}</p>
                        <Badge variant="emerald">{job.matchScore}%</Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate-400 truncate">
                        <Building2 className="h-3 w-3 shrink-0 text-slate-500" />
                        <span className="truncate">{job.company}</span>
                        <span>·</span>
                        <MapPin className="h-3 w-3 shrink-0 text-slate-500" />
                        <span className="truncate">{job.location}</span>
                      </p>
                      {job.matchedSkills.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {job.matchedSkills.slice(0, 3).map((skill) => (
                            <Badge key={skill} variant="neutral">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts + Panels */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chart */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-violet-400" />
              Monthly Activity
            </CardTitle>
            <CardDescription>Applications submitted and interviews scheduled over the last 6 months.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: '#131C2E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#F1F5F9' }}
                  cursor={{ fill: 'rgba(108,99,255,0.08)' }}
                />
                <Legend wrapperStyle={{ color: '#94A3B8', fontSize: '12px' }} />
                <Bar dataKey="applications" name="Applications" fill="#6C63FF" radius={[6, 6, 0, 0]} />
                <Bar dataKey="interviews" name="Interviews" fill="#A78BFA" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Side panels */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-amber-400" />
                Upcoming Interviews
              </CardTitle>
              <Link
                to="/interview-prep"
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-300 transition-colors"
              >
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {data.upcomingInterviews.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No upcoming interviews scheduled.</p>
              ) : (
                <ul className="space-y-3">
                  {data.upcomingInterviews.map((iv) => (
                    <li key={iv.id} className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-white/[0.05] last:border-0">
                      <div>
                        <p className="font-medium text-slate-200 text-sm">
                          {iv.roleTitle} — {iv.company}
                        </p>
                        <p className="text-xs text-slate-500">
                          {iv.roundName} · {new Date(iv.scheduledAt).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="amber">{iv.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Bell className="h-4 w-4 text-violet-400" />
                Recent Alerts
              </CardTitle>
              <Link
                to="/notifications"
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-300 transition-colors"
              >
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentAlerts.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No notifications yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.recentAlerts.map((n) => (
                    <li key={n.id} className="text-xs border-b border-white/[0.05] pb-2 last:border-0 last:pb-0">
                      <p className="font-medium text-slate-300">{n.subject}</p>
                      <p className="text-slate-500 mt-0.5">
                        {n.type.replace(/_/g, ' ')} · {new Date(n.createdAt).toLocaleDateString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
