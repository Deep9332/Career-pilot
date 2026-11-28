import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Download,
  ExternalLink,
  Kanban,
  Loader2,
  Mail,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getErrorMessage } from '@/lib/api';
import type {
  ApplicationItem,
  ApplicationStatus,
  EmailPolishResponse,
  JobDetailItem,
} from '@/types';

const STATUSES: ApplicationStatus[] = [
  'APPLIED',
  'SHORTLISTED',
  'INTERVIEW',
  'SELECTED',
  'REJECTED',
];

const statusLabel: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW: 'Interview',
  SELECTED: 'Selected',
  REJECTED: 'Rejected',
};

const statusBadgeVariant: Record<
  ApplicationStatus,
  'neutral' | 'teal' | 'amber' | 'emerald' | 'rose'
> = {
  APPLIED: 'neutral',
  SHORTLISTED: 'teal',
  INTERVIEW: 'amber',
  SELECTED: 'emerald',
  REJECTED: 'rose',
};

export function ApplicationsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefillJobId = searchParams.get('jobId');

  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create form modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('APPLIED');
  const [followUpDate, setFollowUpDate] = useState('');
  const [salary, setSalary] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [linkedJobId, setLinkedJobId] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);

  // Email polish modal state
  const [polishTarget, setPolishTarget] = useState<ApplicationItem | null>(null);
  const [polishKind, setPolishKind] = useState<'cover_letter' | 'follow_up'>('cover_letter');
  const [polishTone, setPolishTone] = useState<'professional' | 'concise' | 'enthusiastic'>(
    'professional'
  );
  const [existingDraft, setExistingDraft] = useState('');
  const [polishResult, setPolishResult] = useState<EmailPolishResponse | null>(null);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Prefill from /applications?jobId=...
  useEffect(() => {
    if (!prefillJobId) return;
    api
      .get<{ job: JobDetailItem }>(`/api/jobs/${prefillJobId}`)
      .then((res) => {
        const j = res.data.job;
        setLinkedJobId(j.id);
        setCompany(j.company);
        setRoleTitle(j.title);
        setSalary(j.salaryText ?? '');
        setApplyUrl(j.applyUrl);
        setShowCreateModal(true);
        setSearchParams({}, { replace: true });
      })
      .catch(() => {
        setSearchParams({}, { replace: true });
      });
  }, [prefillJobId, setSearchParams]);

  const { data: applications = [], isLoading, error } = useQuery({
    queryKey: ['applications', statusFilter, searchQuery],
    queryFn: async () => {
      const res = await api.get<{ applications: ApplicationItem[] }>('/api/applications', {
        params: {
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        },
      });
      return res.data.applications;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ application: ApplicationItem }>('/api/applications', {
        jobId: linkedJobId,
        company,
        roleTitle,
        status,
        followUpDate: followUpDate || null,
        salary: salary || null,
        applyUrl: applyUrl || null,
        notes: notes || null,
      });
      return res.data.application;
    },
    onSuccess: () => {
      setShowCreateModal(false);
      setLinkedJobId(undefined);
      setCompany('');
      setRoleTitle('');
      setStatus('APPLIED');
      setFollowUpDate('');
      setSalary('');
      setApplyUrl('');
      setNotes('');
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (err) => {
      setFormError(getErrorMessage(err, 'Could not create application.'));
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (params: { id: string; status: ApplicationStatus }) => {
      await api.put(`/api/applications/${params.id}`, { status: params.status });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/applications/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  const polishMutation = useMutation({
    mutationFn: async () => {
      if (!polishTarget) throw new Error('No application selected');
      const res = await api.post<EmailPolishResponse>('/api/ai/email-polish', {
        applicationId: polishTarget.id,
        kind: polishKind,
        company: polishTarget.company,
        roleTitle: polishTarget.roleTitle,
        tone: polishTone,
        existingDraft: existingDraft.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setPolishError(null);
      setPolishResult(data);
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (err) => {
      setPolishError(getErrorMessage(err, 'Could not generate draft.'));
    },
  });

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate();
  }

  function openPolishModal(app: ApplicationItem) {
    setPolishTarget(app);
    setPolishKind('cover_letter');
    setExistingDraft(app.coverLetterDraft ?? '');
    setPolishResult(null);
    setPolishError(null);
    setCopiedNotice(false);
  }

  function exportCsv() {
    const headers = [
      'Company',
      'Role',
      'Status',
      'Applied Date',
      'Follow-Up Date',
      'Salary',
      'Apply URL',
      'Notes',
    ];
    const escape = (val: string | null | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = applications.map((a) =>
      [
        escape(a.company),
        escape(a.roleTitle),
        escape(a.status),
        escape(a.appliedDate.slice(0, 10)),
        escape(a.followUpDate ? a.followUpDate.slice(0, 10) : ''),
        escape(a.salary),
        escape(a.applyUrl),
        escape(a.notes),
      ].join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'careerpilot-applications.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyDraft() {
    if (!polishResult) return;
    const fullText =
      polishKind === 'follow_up'
        ? `Subject: ${polishResult.subject}\n\n${polishResult.body}`
        : polishResult.body;
    await navigator.clipboard.writeText(fullText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">My Applications</h1>
          <p className="text-sm text-slate-400">
            Track job applications, follow-up dates, and draft tailored cover letters or follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={applications.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4" />
            Add Application
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant={statusFilter === 'ALL' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('ALL')}
              >
                All
              </Button>
              {STATUSES.map((s) => (
                <Button
                  key={s}
                  variant={statusFilter === s ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(s)}
                >
                  {statusLabel[s]}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={viewMode === 'table' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setViewMode('table')}
              >
                <Table2 className="h-4 w-4" />
                Table
              </Button>
              <Button
                variant={viewMode === 'board' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setViewMode('board')}
              >
                <Kanban className="h-4 w-4" />
                Board
              </Button>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company or role..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
          <span>Loading applications...</span>
        </div>
      ) : error ? (
        <Alert variant="error">{getErrorMessage(error, 'Failed to load applications.')}</Alert>
      ) : applications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            No applications yet. Click &quot;Add Application&quot; or track one from Find Jobs.
          </CardContent>
        </Card>
      ) : viewMode === 'table' ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] bg-white/[0.02] text-xs font-semibold text-slate-400">
                <tr>
                  <th className="px-4 py-3">Role &amp; Company</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3">Follow-Up</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-white">{app.roleTitle}</p>
                      <p className="text-xs text-slate-400">
                        {app.company}
                        {app.salary ? ` · ${app.salary}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          updateStatusMutation.mutate({
                            id: app.id,
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        className="rounded-lg border border-white/[0.12] bg-[#162035] px-2.5 py-1 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {statusLabel[s]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400">
                      {new Date(app.appliedDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400">
                      {app.followUpDate ? new Date(app.followUpDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openPolishModal(app)}
                          title="Draft / Polish Cover Letter or Follow-Up Email"
                        >
                          <Mail className="h-3.5 w-3.5 text-violet-400" />
                          Email Polish
                        </Button>
                        {app.applyUrl && (
                          <a href={app.applyUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="sm" aria-label="Open job link">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteMutation.mutate(app.id)}
                          aria-label="Delete application"
                        >
                          <Trash2 className="h-4 w-4 text-rose-400 hover:text-rose-300" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-5">
          {STATUSES.map((colStatus) => {
            const colItems = applications.filter((a) => a.status === colStatus);
            return (
              <div
                key={colStatus}
                className="rounded-2xl border border-white/[0.08] bg-[#111827] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <Badge variant={statusBadgeVariant[colStatus]}>{statusLabel[colStatus]}</Badge>
                  <span className="text-xs font-semibold text-slate-400">{colItems.length}</span>
                </div>
                <div className="space-y-2.5">
                  {colItems.map((app) => (
                    <Card key={app.id} className="p-3.5 space-y-2 bg-[#162035] border-white/[0.08]">
                      <div>
                        <p className="text-sm font-semibold text-white">{app.roleTitle}</p>
                        <p className="text-xs text-slate-400">{app.company}</p>
                      </div>
                      <select
                        value={app.status}
                        onChange={(e) =>
                          updateStatusMutation.mutate({
                            id: app.id,
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        className="w-full rounded-lg border border-white/[0.12] bg-[#0E1526] px-2 py-1 text-xs text-slate-200"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {statusLabel[s]}
                          </option>
                        ))}
                      </select>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Add Job Application</CardTitle>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                {formError && <Alert variant="error">{formError}</Alert>}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="company">Company</Label>
                    <Input
                      id="company"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="roleTitle">Role title</Label>
                    <Input
                      id="roleTitle"
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="status">Status</Label>
                    <select
                      id="status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                      className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#162035] px-3 text-sm text-white"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {statusLabel[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="followUpDate">Follow-up date</Label>
                    <Input
                      id="followUpDate"
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="salary">Salary (optional)</Label>
                    <Input
                      id="salary"
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                      placeholder="e.g., 12 LPA"
                    />
                  </div>
                  <div>
                    <Label htmlFor="applyUrl">Job URL (optional)</Label>
                    <Input
                      id="applyUrl"
                      type="url"
                      value={applyUrl}
                      onChange={(e) => setApplyUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Recruiter name, referral details, or next steps..."
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? 'Saving...' : 'Save application'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {polishTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Cover Letter &amp; Follow-Up Email Polish</CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  {polishTarget.roleTitle} at {polishTarget.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPolishTarget(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              {polishError && <Alert variant="error">{polishError}</Alert>}
              {copiedNotice && <Alert variant="success">Copied to clipboard.</Alert>}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Draft type</Label>
                  <select
                    value={polishKind}
                    onChange={(e) => {
                      const next = e.target.value as 'cover_letter' | 'follow_up';
                      setPolishKind(next);
                      setExistingDraft(
                        next === 'cover_letter'
                          ? polishTarget.coverLetterDraft ?? ''
                          : polishTarget.followUpDraft ?? ''
                      );
                    }}
                    className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#162035] px-3 text-sm text-white"
                  >
                    <option value="cover_letter">Cover Letter</option>
                    <option value="follow_up">Follow-Up Email</option>
                  </select>
                </div>
                <div>
                  <Label>Tone</Label>
                  <select
                    value={polishTone}
                    onChange={(e) =>
                      setPolishTone(
                        e.target.value as 'professional' | 'concise' | 'enthusiastic'
                      )
                    }
                    className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#162035] px-3 text-sm text-white"
                  >
                    <option value="professional">Professional</option>
                    <option value="concise">Concise</option>
                    <option value="enthusiastic">Enthusiastic</option>
                  </select>
                </div>
              </div>

              <div>
                <Label>Existing draft to polish (optional)</Label>
                <textarea
                  rows={4}
                  value={existingDraft}
                  onChange={(e) => setExistingDraft(e.target.value)}
                  placeholder="Leave blank to generate a fresh tailored draft, or paste your rough draft to polish..."
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0E1526] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <Button
                type="button"
                disabled={polishMutation.isPending}
                onClick={() => polishMutation.mutate()}
                className="w-full"
              >
                {polishMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate / Polish Draft
                  </>
                )}
              </Button>

              {polishResult && (
                <div className="space-y-3 rounded-2xl border border-violet-500/30 bg-violet-950/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-violet-300">
                      Subject: {polishResult.subject}
                    </p>
                    <Button variant="secondary" size="sm" onClick={copyDraft}>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </Button>
                  </div>
                  <p className="whitespace-pre-line text-sm text-slate-200 leading-relaxed">{polishResult.body}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
