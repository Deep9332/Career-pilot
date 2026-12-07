import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Bot,
  Briefcase,
  CheckCircle2,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getErrorMessage } from '@/lib/api';
import type {
  AdminEmailsResponse,
  AdminJobItem,
  AdminLogsResponse,
  AdminOverview,
  AdminUserItem,
  InboundEmailStatus,
  UserRole,
} from '@/types';

export function AdminPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'emails' ? 'emails' : 'overview';
  const [tab, setTab] = useState<'overview' | 'users' | 'jobs' | 'emails' | 'logs'>(initialTab);
  const [emailStatusFilter, setEmailStatusFilter] = useState<'ALL' | InboundEmailStatus>('ALL');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(true);
  const [replyingEmailId, setReplyingEmailId] = useState<string | null>(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [syncProvider, setSyncProvider] = useState<
    'all' | 'remotive' | 'remoteok' | 'jobicy' | 'himalayas' | 'workingnomads' | 'arbeitnow' | 'adzuna'
  >('all');
  const [syncQuery, setSyncQuery] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add curated job modal
  const [showAddJob, setShowAddJob] = useState(false);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('Bengaluru, India');
  const [workMode, setWorkMode] = useState('Hybrid');
  const [salaryText, setSalaryText] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [description, setDescription] = useState('');

  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => (await api.get<{ overview: AdminOverview }>('/api/admin/overview')).data.overview,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['admin', 'users'],
    enabled: tab === 'users',
    queryFn: async () => (await api.get<{ users: AdminUserItem[] }>('/api/admin/users')).data.users,
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ['admin', 'jobs'],
    enabled: tab === 'jobs',
    queryFn: async () => (await api.get<{ jobs: AdminJobItem[] }>('/api/admin/jobs')).data.jobs,
  });

  const { data: logs } = useQuery({
    queryKey: ['admin', 'logs'],
    enabled: tab === 'logs',
    queryFn: async () => (await api.get<AdminLogsResponse>('/api/admin/logs')).data,
  });

  const { data: emailDesk, isLoading: loadingEmails } = useQuery({
    queryKey: ['admin', 'emails', emailStatusFilter],
    enabled: tab === 'emails',
    queryFn: async () =>
      (
        await api.get<AdminEmailsResponse>('/api/admin/emails', {
          params: emailStatusFilter === 'ALL' ? undefined : { status: emailStatusFilter },
        })
      ).data,
  });

  useEffect(() => {
    if (searchParams.get('tab') === 'emails') {
      setTab('emails');
    }
  }, [searchParams]);

  useEffect(() => {
    if (emailDesk?.rule) {
      setAutoReplyEnabled(emailDesk.rule.autoReplyEnabled);
      setKeywordsInput(emailDesk.rule.importanceKeywords.join(', '));
    }
  }, [emailDesk?.rule]);

  const updateRuleMutation = useMutation({
    mutationFn: async () => {
      const parsedKeywords = keywordsInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const importanceKeywords =
        parsedKeywords.length > 0
          ? parsedKeywords
          : ['interview', 'offer', 'urgent', 'shortlisted', 'salary', 'complaint', 'billing', 'security', 'hr'];
      await api.patch('/api/admin/email-rules', {
        autoReplyEnabled,
        importanceKeywords,
      });
    },
    onSuccess: () => {
      setNotice({ type: 'success', text: 'Auto-reply & importance criteria saved.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emails'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const aiDraftMutation = useMutation({
    mutationFn: async (emailId: string) => {
      const res = await api.post<{ draft: { subject: string; body: string } }>(
        `/api/admin/emails/${emailId}/ai-draft`
      );
      return res.data.draft;
    },
    onSuccess: (draft) => {
      setReplySubject(draft.subject);
      setReplyBody(draft.body);
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const sendAdminReplyMutation = useMutation({
    mutationFn: async (emailId: string) => {
      await api.post(`/api/admin/emails/${emailId}/reply`, {
        replySubject: replySubject.trim(),
        replyBody: replyBody.trim(),
      });
    },
    onSuccess: () => {
      setNotice({ type: 'success', text: 'Manual reply sent via SendGrid!' });
      setReplyingEmailId(null);
      setReplySubject('');
      setReplyBody('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emails'] });
      void queryClient.invalidateQueries({ queryKey: ['emails', 'inbox'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const syncGmailMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ synced: number; skipped: number }>('/api/admin/emails/sync-gmail');
      return res.data;
    },
    onSuccess: (res) => {
      setNotice({
        type: 'success',
        text: `Gmail sync complete: ${res.synced} new email(s) imported, ${res.skipped} skipped.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emails'] });
      void queryClient.invalidateQueries({ queryKey: ['emails', 'inbox'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const deleteEmailMutation = useMutation({
    mutationFn: async (emailId: string) => {
      await api.delete(`/api/admin/emails/${emailId}`);
      return emailId;
    },
    onSuccess: (deletedId) => {
      if (replyingEmailId === deletedId) {
        setReplyingEmailId(null);
      }
      setNotice({ type: 'success', text: 'Email deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emails'] });
      void queryClient.invalidateQueries({ queryKey: ['emails', 'inbox'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const updateUserMutation = useMutation({
    mutationFn: async (params: { id: string; isActive?: boolean; role?: UserRole }) => {
      await api.patch(`/api/admin/users/${params.id}`, {
        isActive: params.isActive,
        role: params.role,
      });
    },
    onSuccess: () => {
      setNotice({ type: 'success', text: 'User updated.' });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ provider: string; fetchedCount: number; newCount: number }>(
        '/api/admin/jobs/sync',
        { provider: syncProvider, query: syncQuery.trim() || undefined }
      );
      return res.data;
    },
    onSuccess: (res) => {
      setNotice({
        type: 'success',
        text: `Synced ${res.fetchedCount} jobs from ${res.provider} (${res.newCount} new).`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const createJobMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/jobs', {
        title,
        company,
        location,
        workMode: workMode || undefined,
        salaryText: salaryText || undefined,
        applyUrl,
        requiredSkills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description,
      });
    },
    onSuccess: () => {
      setShowAddJob(false);
      setTitle('');
      setCompany('');
      setSalaryText('');
      setApplyUrl('');
      setSkillsText('');
      setDescription('');
      setNotice({ type: 'success', text: 'Curated job published.' });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const toggleJobMutation = useMutation({
    mutationFn: async (params: { id: string; isActive: boolean }) => {
      await api.patch(`/api/admin/jobs/${params.id}`, { isActive: params.isActive });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });

  const deleteJobMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/admin/jobs/${id}`);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });

  function handleCreateJob(e: FormEvent) {
    e.preventDefault();
    createJobMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-white">
            <ShieldCheck className="h-6 w-6 text-blue-400" />
            Platform Admin Panel
          </h1>
          <p className="text-sm text-slate-400">
            Manage users, curate or sync job listings, and monitor email &amp; worker logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['overview', 'users', 'jobs', 'emails', 'logs'] as const).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={tab === t ? 'primary' : 'outline'}
              onClick={() => {
                setTab(t);
                setSearchParams(t === 'emails' ? { tab: 'emails' } : {});
                setNotice(null);
              }}
            >
              {t === 'overview'
                ? 'Overview'
                : t === 'users'
                  ? 'Users'
                  : t === 'jobs'
                    ? 'Jobs & Sync'
                    : t === 'emails'
                      ? 'Email Desk'
                      : 'Logs'}
            </Button>
          ))}
        </div>
      </div>

      {notice && (
        <Alert variant={notice.type === 'error' ? 'error' : 'success'}>{notice.text}</Alert>
      )}

      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {loadingOverview || !overview ? (
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              <span>Loading overview...</span>
            </div>
          ) : (
            <>
              <Card>
                <CardContent className="pt-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Users (Active / Total)</span>
                    <Users className="h-4 w-4 text-blue-400" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {overview.activeUsers} / {overview.totalUsers}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Jobs (Active / Total)</span>
                    <Briefcase className="h-4 w-4 text-blue-400" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {overview.activeJobs} / {overview.totalJobs}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Applications / Resumes</span>
                    <Activity className="h-4 w-4 text-blue-400" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {overview.totalApplications} / {overview.totalResumes}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Emails (Sent / Failed)</span>
                    <Mail className="h-4 w-4 text-blue-400" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {overview.sentEmails} / {overview.failedEmails}
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {tab === 'users' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Registered Users ({users.length})</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === 'ADMIN' ? 'teal' : 'neutral'}>{u.role}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.isActive ? 'emerald' : 'rose'}>
                        {u.isActive ? 'Active' : 'Blocked'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {u._count.applications} apps · {u._count.resumes} resumes
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateUserMutation.mutate({ id: u.id, isActive: !u.isActive })
                        }
                      >
                        {u.isActive ? 'Block' : 'Unblock'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateUserMutation.mutate({
                            id: u.id,
                            role: u.role === 'ADMIN' ? 'USER' : 'ADMIN',
                          })
                        }
                      >
                        {u.role === 'ADMIN' ? 'Set User' : 'Make Admin'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'jobs' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <Label>Provider</Label>
                  <select
                    value={syncProvider}
                    onChange={(e) =>
                      setSyncProvider(
                        e.target.value as
                          | 'all'
                          | 'remotive'
                          | 'remoteok'
                          | 'jobicy'
                          | 'himalayas'
                          | 'workingnomads'
                          | 'arbeitnow'
                          | 'adzuna'
                      )
                    }
                    className="flex h-10 rounded-xl border border-white/[0.12] bg-[#181D2A] px-3 text-sm text-white"
                  >
                    <option value="all">All Free Live Feeds (6 Portals — No Key)</option>
                    <option value="remotive">Remotive (Global Remote)</option>
                    <option value="remoteok">RemoteOK (Global Tech)</option>
                    <option value="jobicy">Jobicy (Global Remote)</option>
                    <option value="himalayas">Himalayas (Tech &amp; Marketing)</option>
                    <option value="workingnomads">WorkingNomads (Remote)</option>
                    <option value="arbeitnow">Arbeitnow (Hybrid / Remote / EU)</option>
                    <option value="adzuna">Adzuna (Optional API Key)</option>
                  </select>
                </div>
                <div>
                  <Label>Keyword (optional)</Label>
                  <Input
                    value={syncQuery}
                    onChange={(e) => setSyncQuery(e.target.value)}
                    placeholder="e.g., react, node"
                  />
                </div>
                <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
                  <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                  Sync Jobs
                </Button>
              </div>

              <Button variant="outline" onClick={() => setShowAddJob(true)}>
                <Plus className="h-4 w-4" />
                Add Curated Job
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">All Job Listings ({jobs.length})</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Role &amp; Company</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{j.title}</p>
                        <p className="text-xs text-slate-500">
                          {j.company} · {j.location}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={j.createdByAdmin ? 'teal' : 'neutral'}>{j.source}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={j.isActive ? 'emerald' : 'rose'}>
                          {j.isActive ? 'Visible' : 'Hidden'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toggleJobMutation.mutate({ id: j.id, isActive: !j.isActive })
                          }
                        >
                          {j.isActive ? 'Hide' : 'Show'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteJobMutation.mutate(j.id)}
                          aria-label="Delete job"
                        >
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'emails' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Auto-Reply &amp; Importance Criteria
              </CardTitle>
              <CardDescription>
                Normal emails get an automatic AI reply via SendGrid. Emails matching these importance keywords (or classified as high priority by AI) skip auto-reply and wait for manual Admin reply.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  id="autoReplyToggle"
                  type="checkbox"
                  checked={autoReplyEnabled}
                  onChange={(e) => setAutoReplyEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 accent-blue-500 text-blue-400"
                />
                <Label htmlFor="autoReplyToggle">
                  Enable automatic AI reply for normal (non-important) incoming emails
                </Label>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="importanceKeywords">
                  Importance Keywords (comma-separated)
                </Label>
                <Input
                  id="importanceKeywords"
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  placeholder="interview, offer, urgent, shortlisted, salary, complaint, billing, security, hr"
                />
              </div>
              <Button
                size="sm"
                onClick={() => updateRuleMutation.mutate()}
                disabled={updateRuleMutation.isPending}
              >
                {updateRuleMutation.isPending ? 'Saving...' : 'Save Criteria'}
              </Button>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: `All (${emailDesk?.counts.total ?? 0})` },
                  {
                    id: 'NEEDS_ADMIN_REPLY',
                    label: `Needs Admin Reply (${emailDesk?.counts.needsReplyCount ?? 0})`,
                  },
                  {
                    id: 'AUTO_REPLIED',
                    label: `Auto-Replied (${emailDesk?.counts.autoRepliedCount ?? 0})`,
                  },
                  {
                    id: 'ADMIN_REPLIED',
                    label: `Admin Replied (${emailDesk?.counts.adminRepliedCount ?? 0})`,
                  },
                ] as const
              ).map((f) => (
                <Button
                  key={f.id}
                  size="sm"
                  variant={emailStatusFilter === f.id ? 'primary' : 'outline'}
                  onClick={() => setEmailStatusFilter(f.id)}
                >
                  {f.label}
                </Button>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => syncGmailMutation.mutate()}
              disabled={syncGmailMutation.isPending}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${syncGmailMutation.isPending ? 'animate-spin' : ''}`}
              />
              {syncGmailMutation.isPending ? 'Syncing Gmail...' : 'Sync Gmail'}
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Inbound Email Queue</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingEmails ? (
                <div className="flex items-center gap-2 text-sm text-slate-500 py-6">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading emails...
                </div>
              ) : !emailDesk || emailDesk.emails.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No inbound emails match this filter yet.
                </p>
              ) : (
                emailDesk.emails.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#181D2A] p-4 space-y-3 min-w-0 overflow-hidden"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-white break-words [overflow-wrap:anywhere]">{item.subject}</p>
                        <p className="text-xs text-slate-400 break-words [overflow-wrap:anywhere]">
                          From: {item.senderName ? `${item.senderName} <${item.senderEmail}>` : item.senderEmail} → {item.recipientEmail} ·{' '}
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {item.importance === 'IMPORTANT' ? (
                          <Badge variant="rose" className="gap-1">
                            <AlertTriangle className="h-3 w-3" /> Important
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Normal</Badge>
                        )}
                        {item.status === 'AUTO_REPLIED' && (
                          <Badge variant="emerald" className="gap-1">
                            <Bot className="h-3 w-3" /> Auto-Replied
                          </Badge>
                        )}
                        {item.status === 'NEEDS_ADMIN_REPLY' && (
                          <Badge variant="amber" className="gap-1">
                            <UserCheck className="h-3 w-3" /> Needs Manual Reply
                          </Badge>
                        )}
                        {item.status === 'ADMIN_REPLIED' && (
                          <Badge variant="emerald" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Admin Replied
                          </Badge>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-slate-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-64 overflow-y-auto rounded-xl bg-[#0E1117] p-3.5 border border-white/[0.08]">
                      {item.body}
                    </p>

                    {item.importanceReason && (
                      <p className="text-xs text-slate-400">
                        Criteria match: {item.importanceReason}
                      </p>
                    )}

                    {item.replyBody && (
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3.5 space-y-1">
                        <p className="text-xs font-semibold text-emerald-400">
                          Sent Reply ({item.repliedBy === 'AUTO_AI' ? 'Auto AI' : item.repliedBy || 'Admin'})
                        </p>
                        <p className="text-sm text-slate-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {item.replyBody}
                        </p>
                      </div>
                    )}

                    {replyingEmailId === item.id ? (
                      <div className="rounded-xl border border-white/[0.08] bg-[#0E1117] p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">
                            Manual Reply to {item.senderEmail}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => aiDraftMutation.mutate(item.id)}
                            disabled={aiDraftMutation.isPending}
                          >
                            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                            {aiDraftMutation.isPending ? 'Drafting...' : 'AI Draft Reply'}
                          </Button>
                        </div>
                        <Input
                          value={replySubject}
                          onChange={(e) => setReplySubject(e.target.value)}
                          placeholder="Reply subject"
                        />
                        <textarea
                          rows={4}
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Write your manual reply..."
                          className="w-full rounded-xl border border-white/[0.12] bg-[#131722] px-3 py-2 text-sm text-slate-100"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setReplyingEmailId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => sendAdminReplyMutation.mutate(item.id)}
                            disabled={
                              sendAdminReplyMutation.isPending ||
                              !replySubject.trim() ||
                              !replyBody.trim()
                            }
                          >
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            {sendAdminReplyMutation.isPending ? 'Sending...' : 'Send Reply'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={deleteEmailMutation.isPending}
                          onClick={() => deleteEmailMutation.mutate(item.id)}
                          aria-label={`Delete email ${item.subject}`}
                        >
                          <Trash2 className="mr-1.5 h-3.5 w-3.5 text-rose-400" />
                          <span className="text-rose-400">Delete</span>
                        </Button>
                        <Button
                          size="sm"
                          variant={item.status === 'NEEDS_ADMIN_REPLY' ? 'primary' : 'outline'}
                          onClick={() => {
                            setReplyingEmailId(item.id);
                            setReplySubject(`Re: ${item.subject}`);
                            setReplyBody(item.replyBody || '');
                          }}
                        >
                          <Mail className="mr-1.5 h-3.5 w-3.5" />
                          {item.status === 'NEEDS_ADMIN_REPLY' ? 'Reply Manually' : 'Send Follow-up Reply'}
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'logs' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Job Sync Logs</CardTitle>
              <CardDescription>External API ingestion &amp; outage logs.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {logs?.syncLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-white/[0.08] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{log.provider}</span>
                    <Badge variant={log.status === 'SUCCESS' ? 'emerald' : 'rose'}>
                      {log.status}
                    </Badge>
                  </div>
                  <p className="text-slate-400">
                    Fetched: {log.fetchedCount} · New: {log.newCount}
                  </p>
                  {log.errorMessage && <p className="text-rose-600">{log.errorMessage}</p>}
                  <p className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Email Delivery Logs</CardTitle>
              <CardDescription>SendGrid / dev preview queue statuses.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {logs?.emailLogs.map((email) => (
                <div
                  key={email.id}
                  className="rounded-lg border border-white/[0.08] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">{email.subject}</span>
                    <Badge
                      variant={
                        email.deliveryStatus === 'SENT'
                          ? 'emerald'
                          : email.deliveryStatus === 'QUEUED'
                            ? 'amber'
                            : 'rose'
                      }
                    >
                      {email.deliveryStatus}
                    </Badge>
                  </div>
                  <p className="text-slate-400">
                    {email.user.email} · {email.type}
                  </p>
                  {email.errorMessage && <p className="text-rose-600">{email.errorMessage}</p>}
                  <p className="text-slate-400">{new Date(email.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {showAddJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Add Curated Job</CardTitle>
              <button
                type="button"
                onClick={() => setShowAddJob(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateJob} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Job title</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., SDE-1 Full Stack"
                      required
                    />
                  </div>
                  <div>
                    <Label>Company</Label>
                    <Input
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="e.g., Razorpay"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Location</Label>
                    <Input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label>Work mode</Label>
                    <Input
                      value={workMode}
                      onChange={(e) => setWorkMode(e.target.value)}
                      placeholder="Remote / Hybrid / Onsite"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Salary (optional)</Label>
                    <Input
                      value={salaryText}
                      onChange={(e) => setSalaryText(e.target.value)}
                      placeholder="e.g., 12-18 LPA"
                    />
                  </div>
                  <div>
                    <Label>Apply URL</Label>
                    <Input
                      type="url"
                      value={applyUrl}
                      onChange={(e) => setApplyUrl(e.target.value)}
                      placeholder="https://careers.company.com/..."
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label>Required skills (comma-separated)</Label>
                  <Input
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="React, TypeScript, Node.js, PostgreSQL"
                  />
                </div>
                <div>
                  <Label>Job description</Label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    className="w-full rounded-lg border border-white/20 accent-blue-500 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowAddJob(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createJobMutation.isPending}>
                    {createJobMutation.isPending ? 'Publishing...' : 'Publish Job'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
