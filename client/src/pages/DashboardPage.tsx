import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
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
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
        <span>Loading dashboard analytics...</span>
      </div>
    );
  }

  if (error || !data) {
    return <Alert variant="error">{getErrorMessage(error, 'Unable to load dashboard.')}</Alert>;
  }

  const kpiCards = [
    { label: 'Jobs Found', value: data.kpis.totalJobs, icon: Search, tone: 'text-[#0D9488] bg-[#E6F7F5]' },
    { label: 'Matching Jobs', value: data.kpis.matchingJobs, icon: Sparkles, tone: 'text-teal-700 bg-teal-50' },
    {
      label: 'Applications',
      value: data.kpis.totalApplications,
      icon: Briefcase,
      tone: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Interviews',
      value: data.kpis.interviewsScheduled,
      icon: Calendar,
      tone: 'text-amber-700 bg-amber-50',
    },
    { label: 'Selected', value: data.kpis.selectedCount, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Rejected', value: data.kpis.rejectedCount, icon: XCircle, tone: 'text-rose-700 bg-rose-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#090F1E] text-white p-6 sm:p-7 shadow-sm relative overflow-hidden flex flex-wrap items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#0D9488]/25 blur-3xl"
        />
        <div className="relative">
          <p className="text-xs font-medium text-[#2DD4BF]">CareerPilot Overview</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Welcome back, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Track your job discovery, application pipeline, and upcoming interview reminders.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2.5">
          <Link to="/jobs">
            <Button size="sm">Find Jobs</Button>
          </Link>
          <Link to="/resume-analyzer">
            <Button
              variant="outline"
              size="sm"
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              Resume Analyzer
            </Button>
          </Link>
          {isAdmin && (
            <Link to="/admin">
              <Button
                variant="outline"
                size="sm"
                className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Panel
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="transition-shadow hover:shadow-sm">
              <CardContent className="pt-5 pb-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{item.label}</span>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${item.tone}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {item.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">Monthly Activity (Last 6 Months)</CardTitle>
            <CardDescription>Applications submitted and interviews scheduled.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="applications" name="Applications" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="interviews" name="Interviews" fill="#0B1324" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-[#0F766E]" />
                Upcoming Interviews
              </CardTitle>
              <Link to="/interview-prep" className="text-xs font-medium text-[#0F766E] hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {data.upcomingInterviews.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming interviews scheduled.</p>
              ) : (
                <ul className="space-y-3">
                  {data.upcomingInterviews.map((iv) => (
                    <li key={iv.id} className="flex items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">
                          {iv.roleTitle} — {iv.company}
                        </p>
                        <p className="text-xs text-slate-500">
                          {iv.roundName} · {new Date(iv.scheduledAt).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="teal">{iv.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-[#0F766E]" />
                Recent Alerts
              </CardTitle>
              <Link to="/notifications" className="text-xs font-medium text-[#0F766E] hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentAlerts.length === 0 ? (
                <p className="text-xs text-slate-500">No notifications yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.recentAlerts.map((n) => (
                    <li key={n.id} className="text-xs border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                      <p className="font-medium text-slate-900">{n.subject}</p>
                      <p className="text-slate-500">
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
