import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, getErrorMessage } from '@/lib/api';
import type { JobDetailItem, JobMatchDetail } from '@/types';

export function JobDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: job, isLoading, error } = useQuery({
    queryKey: ['job', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await api.get<{ job: JobDetailItem }>(`/api/jobs/${id}`);
      return res.data.job;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (currentlySaved: boolean) => {
      if (!id) return;
      if (currentlySaved) {
        await api.delete(`/api/jobs/${id}/save`);
      } else {
        await api.post(`/api/jobs/${id}/save`);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job', id] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const matchMutation = useMutation({
    mutationFn: async (refresh: boolean) => {
      const res = await api.get<{ match: JobMatchDetail; cached: boolean }>(
        `/api/jobs/${id}/match`,
        { params: refresh ? { refresh: 'true' } : undefined }
      );
      return res.data.match;
    },
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['job', id] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => {
      setActionError(getErrorMessage(err, 'Could not compute job match score.'));
    },
  });

  const roadmapMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ match: JobMatchDetail }>(`/api/jobs/${id}/roadmap`);
      return res.data.match;
    },
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['job', id] });
    },
    onError: (err) => {
      setActionError(getErrorMessage(err, 'Could not generate 7-day learning roadmap.'));
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
        <span>Loading job details...</span>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="space-y-4">
        <Link to="/jobs">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Find Jobs
          </Button>
        </Link>
        <Alert variant="error">{getErrorMessage(error, 'Job not found.')}</Alert>
      </div>
    );
  }

  const match = job.match;
  const roadmap = match?.learningRoadmap;
  const scoreColor =
    !match
      ? 'bg-slate-700'
      : match.matchScore >= 75
        ? 'bg-emerald-500'
        : match.matchScore >= 50
          ? 'bg-amber-500'
          : 'bg-rose-500';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/jobs">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Find Jobs
          </Button>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate(job.isSaved)}
          >
            {job.isSaved ? (
              <>
                <BookmarkCheck className="h-4 w-4 text-blue-400" />
                Saved
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" />
                Save Job
              </>
            )}
          </Button>

          <Link to={`/applications?jobId=${job.id}`}>
            <Button variant="outline" size="sm">
              Track Application
            </Button>
          </Link>

          <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
            <Button size="sm">
              Apply Now
              <ExternalLink className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>

      {actionError && <Alert variant="error">{actionError}</Alert>}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle className="text-xl">{job.title}</CardTitle>
              <CardDescription className="mt-1.5 flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  {job.company}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {job.location}
                </span>
                {job.workMode && <Badge variant="neutral">{job.workMode}</Badge>}
                {job.salaryText && <Badge variant="emerald">{job.salaryText}</Badge>}
                <Badge variant="neutral">Source: {job.source}</Badge>
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card className="border-blue-500/25">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Compatibility Breakdown</CardTitle>
            <CardDescription>
              Automated estimate comparing your profile and active resume against this role.
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant={match ? 'outline' : 'primary'}
            disabled={matchMutation.isPending}
            onClick={() => matchMutation.mutate(Boolean(match))}
          >
            {matchMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Evaluating...
              </>
            ) : match ? (
              <>
                <RefreshCw className="h-4 w-4" />
                Refresh Match
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Compute Match Score
              </>
            )}
          </Button>
        </CardHeader>

        <CardContent className="space-y-5">
          {!match ? (
            <p className="text-sm text-slate-400">
              Click &quot;Compute Match Score&quot; to see matching skills, skill gaps, and
              tailored preparation tips for this role.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-300">Estimated Match Score</span>
                  <span className="text-lg font-bold text-white">{match.matchScore}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full transition-all ${scoreColor}`}
                    style={{ width: `${match.matchScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-400">
                  Disclaimer: This percentage is an automated estimate to guide preparation, not a
                  guarantee of selection.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/25 p-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-emerald-300 mb-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Matching Skills ({match.matchingSkills.length})
                  </h3>
                  {match.matchingSkills.length === 0 ? (
                    <p className="text-xs text-slate-400">No direct skill matches detected.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {match.matchingSkills.map((skill) => (
                        <Badge key={skill} variant="emerald">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-300 mb-2.5">
                    <XCircle className="h-4 w-4 text-amber-400" />
                    Missing Skills ({match.missingSkills.length})
                  </h3>
                  {match.missingSkills.length === 0 ? (
                    <p className="text-xs text-slate-400">No major skill gaps detected.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {match.missingSkills.map((skill) => (
                        <Badge key={skill} variant="amber">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white mb-2">
                  <Lightbulb className="h-4 w-4 text-blue-400" />
                  Suggestions
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300">
                  {match.suggestions.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck className="h-4 w-4 text-blue-400" />
              7-Day Missing-Skill Learning Roadmap
            </CardTitle>
            <CardDescription>
              Focused 7-day study checklist to close skill gaps for this job.
            </CardDescription>
          </div>

          <Button
            size="sm"
            variant="outline"
            disabled={roadmapMutation.isPending}
            onClick={() => roadmapMutation.mutate()}
          >
            {roadmapMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : roadmap ? (
              'Regenerate 7-Day Plan'
            ) : (
              'Generate 7-Day Plan'
            )}
          </Button>
        </CardHeader>

        <CardContent>
          {!roadmap ? (
            <p className="text-sm text-slate-400">
              Click &quot;Generate 7-Day Plan&quot; to build a day-by-day checklist for any missing
              skills.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-200">{roadmap.summary}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {roadmap.days.map((item) => (
                  <div
                    key={item.day}
                    className="rounded-xl border border-white/[0.08] bg-[#181D2A] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="blue">Day {item.day}</Badge>
                    </div>
                    <h4 className="text-sm font-semibold text-white">{item.focusTopic}</h4>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-300">
                      {item.tasks.map((task, i) => (
                        <li key={i}>{task}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Job Description</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {job.description}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
