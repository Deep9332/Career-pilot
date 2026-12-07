import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { api, getErrorMessage } from '@/lib/api';
import type { EmailPolishResponse, JobReadinessData, ResumeItem } from '@/types';

interface EasyApplyModalProps {
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
    source: string;
  };
  onClose: () => void;
  onSuccess?: (deliveredToRecruiter: boolean) => void;
}

export function EasyApplyModal({ job, onClose, onSuccess }: EasyApplyModalProps) {
  const queryClient = useQueryClient();
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [coverLetter, setCoverLetter] = useState('');
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { data: resumes = [] } = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => (await api.get<{ resumes: ResumeItem[] }>('/api/resume')).data.resumes,
  });

  const { data: readinessData, isLoading: loadingReadiness } = useQuery({
    queryKey: ['job-readiness', job.id],
    queryFn: async () =>
      (await api.post<{ readiness: JobReadinessData }>('/api/ai/job-readiness', { jobId: job.id }))
        .data.readiness,
  });

  const activeResume = resumes.find((r) => r.isActive) ?? resumes[0] ?? null;
  const effectiveResumeId = selectedResumeId || activeResume?.id || '';

  const polishMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<EmailPolishResponse>('/api/ai/email-polish', {
        kind: 'cover_letter',
        company: job.company,
        roleTitle: job.title,
        tone: 'professional',
        existingDraft: coverLetter.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setCoverLetter(data.body);
    },
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ deliveredToRecruiter: boolean }>(`/api/jobs/${job.id}/apply`, {
        resumeId: effectiveResumeId || undefined,
        coverLetter: coverLetter.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setSubmitError(null);
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['job', job.id] });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      onSuccess?.(data.deliveredToRecruiter);
      onClose();
    },
    onError: (err) => {
      setSubmitError(getErrorMessage(err, 'Could not submit application.'));
    },
  });

  function copySnippet(key: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    applyMutation.mutate();
  }

  const readinessBadgeVariant =
    readinessData?.readinessLevel === 'STRONG_FIT'
      ? 'emerald'
      : readinessData?.readinessLevel === 'FIX_GAPS_FIRST'
        ? 'amber'
        : 'neutral';

  const readinessLabel =
    readinessData?.readinessLevel === 'STRONG_FIT'
      ? 'Strong Fit — Apply Now'
      : readinessData?.readinessLevel === 'FIX_GAPS_FIRST'
        ? 'Fix 1–2 Gaps Before Final Submit'
        : 'Stretch Role — Use Referral DM';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-white/[0.12] bg-[#131722] shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">1-Click Easy Apply</CardTitle>
              {job.source === 'company-direct' && (
                <Badge variant="emerald">Direct to Company Recruiter</Badge>
              )}
            </div>
            <CardDescription className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-200">
                {job.title} · {job.company}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <MapPin className="h-3 w-3 text-blue-400" />
                {job.location}
              </span>
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close apply dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </CardHeader>

        <CardContent className="pt-5 space-y-5">
          {submitError && <Alert variant="error">{submitError}</Alert>}

          {/* Pre-Apply Readiness Check */}
          <div className="rounded-xl border border-blue-500/25 bg-blue-950/20 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-blue-300">
                <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                Pre-Apply ATS Readiness Check
              </span>
              {loadingReadiness ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
              ) : readinessData ? (
                <Badge variant={readinessBadgeVariant}>
                  {readinessLabel} ({readinessData.readinessScore}%)
                </Badge>
              ) : null}
            </div>

            {readinessData && (
              <>
                <p className="text-xs text-slate-300 leading-relaxed">{readinessData.verdict}</p>
                {readinessData.resumeBullets[0] && (
                  <div className="rounded-lg border border-white/[0.08] bg-[#0E1117] p-2.5 flex items-start justify-between gap-2">
                    <div className="text-xs text-slate-300">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-400 mb-0.5">
                        Suggested Resume Bullet
                      </span>
                      {readinessData.resumeBullets[0]}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => copySnippet('bullet', readinessData.resumeBullets[0]!)}
                    >
                      {copiedKey === 'bullet' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Resume Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="easy-apply-resume">Attach Resume (In-App)</Label>
                <Link
                  to="/resume-analyzer"
                  onClick={onClose}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  + Upload new PDF
                </Link>
              </div>
              {resumes.length === 0 ? (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-300 flex items-center justify-between gap-2">
                  <span>No PDF resume uploaded yet — your profile skills will still be sent.</span>
                  <Link to="/resume-analyzer" onClick={onClose}>
                    <Button type="button" size="sm" variant="outline">
                      Upload PDF
                    </Button>
                  </Link>
                </div>
              ) : (
                <select
                  id="easy-apply-resume"
                  value={effectiveResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#181D2A] px-3 text-sm text-white"
                >
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fileName} ({r.extractedSkills.length} skills){r.isActive ? ' — Active' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Cover Letter / Pitch */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="easy-apply-cover">Cover Note / Why You Fit (optional)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={polishMutation.isPending}
                  onClick={() => polishMutation.mutate()}
                >
                  {polishMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                  )}
                  Generate Cover Note
                </Button>
              </div>
              <textarea
                id="easy-apply-cover"
                rows={4}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                placeholder="Write a quick note for the recruiter, or click Generate Cover Note..."
                className="w-full rounded-xl border border-white/[0.12] bg-[#0E1117] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Quick Note */}
            <div className="space-y-1.5">
              <Label htmlFor="easy-apply-notes">Availability / Notice Period Note (optional)</Label>
              <input
                id="easy-apply-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Immediate joiner · Open to relocate"
                className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#0E1117] px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <FileText className="h-3.5 w-3.5 text-emerald-400" />
                <span>Tracked automatically in My Applications</span>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={applyMutation.isPending}>
                  {applyMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Submit Application
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>

          {readinessData?.referralDm && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0E1117] p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
                  Bonus: LinkedIn Referral DM (Copy &amp; Send)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => copySnippet('dm', readinessData.referralDm)}
                >
                  {copiedKey === 'dm' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{readinessData.referralDm}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>,
    document.body
  );
}
