import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { EasyApplyModal } from '@/components/EasyApplyModal';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, getErrorMessage } from '@/lib/api';
import type { JobsListResponse, SyncJobsResponse } from '@/types';

const WORK_MODES = ['All', 'Remote', 'Hybrid', 'On-site'] as const;
const INDIA_LOCATIONS = ['All', 'India', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Ahmedabad'] as const;

export function FindJobsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'recommended' | 'all' | 'direct' | 'saved'>('all');
  const [sortMode, setSortMode] = useState<'best_match' | 'newest'>('best_match');
  const [workMode, setWorkMode] = useState<string>('All');
  const [searchInput, setSearchInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedLocation, setAppliedLocation] = useState('');
  const [page, setPage] = useState(1);
  const [trackedJobIds, setTrackedJobIds] = useState<Record<string, boolean>>({});
  const [expandedDescIds, setExpandedDescIds] = useState<Record<string, boolean>>({});
  const [applyingJob, setApplyingJob] = useState<JobsListResponse['jobs'][number] | null>(null);
  const [syncNotice, setSyncNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['jobs', tab, sortMode, workMode, appliedSearch, appliedLocation, page],
    queryFn: async () => {
      const res = await api.get<JobsListResponse>('/api/jobs', {
        params: {
          search: appliedSearch || undefined,
          location: appliedLocation || undefined,
          workMode: workMode !== 'All' ? workMode : undefined,
          savedOnly: tab === 'saved' ? 'true' : 'false',
          directOnly: tab === 'direct' ? 'true' : 'false',
          recommendedOnly: tab === 'recommended' ? 'true' : 'false',
          sort: tab === 'recommended' ? 'best_match' : sortMode,
          page,
          limit: 10,
        },
      });
      return res.data;
    },
  });

  const matchingContext = data?.matchingContext;
  const candidateSkills = matchingContext?.candidateSkills ?? [];

  const syncMutation = useMutation({
    mutationFn: async () => {
      const topQuery =
        appliedSearch ||
        matchingContext?.preferredRoles?.[0] ||
        candidateSkills[0] ||
        undefined;
      const res = await api.post<SyncJobsResponse>('/api/jobs/sync', {
        provider: 'all',
        query: topQuery,
      });
      return res.data;
    },
    onSuccess: (result) => {
      setSyncNotice({
        type: 'success',
        text: `Synced ${result.fetchedCount} live jobs from ${result.provider} (${result.newCount} new).`,
      });
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setSyncNotice({
        type: 'error',
        text: getErrorMessage(err, 'Job sync failed.'),
      });
    },
  });

  const toggleSaveMutation = useMutation({
    mutationFn: async (params: { jobId: string; isSaved: boolean }) => {
      if (params.isSaved) {
        await api.delete(`/api/jobs/${params.jobId}/save`);
      } else {
        await api.post(`/api/jobs/${params.jobId}/save`);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const trackMutation = useMutation({
    mutationFn: async (job: {
      id: string;
      company: string;
      title: string;
      salaryText: string | null;
      applyUrl: string;
    }) => {
      await api.post('/api/applications', {
        jobId: job.id,
        company: job.company,
        roleTitle: job.title,
        status: 'APPLIED',
        salary: job.salaryText || undefined,
        applyUrl: job.applyUrl,
      });
      return job.id;
    },
    onSuccess: (jobId) => {
      setTrackedJobIds((prev) => ({ ...prev, [jobId]: true }));
      setSyncNotice({
        type: 'success',
        text: 'Added to My Applications tracker.',
      });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setSyncNotice({
        type: 'error',
        text: getErrorMessage(err, 'Could not track application.'),
      });
    },
  });

  function handleFilterSubmit(e: FormEvent) {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setAppliedLocation(locationInput.trim());
    setPage(1);
  }

  const jobs = data?.jobs ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Find Jobs</h1>
          <p className="text-sm text-slate-400">
            Jobs automatically ranked against your resume and profile skills.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/resume-analyzer">
            <Button variant="outline" size="sm">
              <FileText className="h-4 w-4 text-blue-400" />
              {candidateSkills.length > 0 ? 'Update Resume' : 'Upload Resume'}
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => {
              setSyncNotice(null);
              syncMutation.mutate();
            }}
            disabled={syncMutation.isPending}
          >
            <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
            {syncMutation.isPending ? 'Syncing jobs...' : 'Sync Live Jobs'}
          </Button>
        </div>
      </div>

      {syncNotice && (
        <Alert variant={syncNotice.type === 'error' ? 'error' : 'success'}>
          {syncNotice.text}
        </Alert>
      )}

      {/* Active Resume / Profile Skills Banner */}
      <Card className="border-blue-500/20 bg-gradient-to-r from-[#131722] to-[#0E1117]">
        <CardContent className="py-4">
          {candidateSkills.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                  <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                  Auto-matching {candidateSkills.length} skill(s)
                  {matchingContext?.activeResumeName ? ` from ${matchingContext.activeResumeName}` : ''}:
                </span>
                {candidateSkills.slice(0, 8).map((skill) => (
                  <Badge key={skill} variant="blue">
                    {skill}
                  </Badge>
                ))}
                {candidateSkills.length > 8 && (
                  <span className="text-xs text-slate-400">
                    +{candidateSkills.length - 8} more
                  </span>
                )}
              </div>
              <Link
                to="/profile"
                className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
              >
                Edit skills →
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-300">
                Upload your PDF resume once — we&apos;ll automatically extract your skills and rank every matching job here.
              </p>
              <Link to="/resume-analyzer">
                <Button size="sm" variant="secondary">
                  <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                  Upload Resume to Auto-Match
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={tab === 'recommended' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setTab('recommended');
                  setPage(1);
                }}
              >
                <Sparkles className="h-4 w-4" />
                Matched For You
              </Button>
              <Button
                type="button"
                variant={tab === 'all' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setTab('all');
                  setPage(1);
                }}
              >
                All Jobs
              </Button>
              <Button
                type="button"
                variant={tab === 'direct' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setTab('direct');
                  setPage(1);
                }}
              >
                <Building2 className="h-4 w-4 text-emerald-400" />
                Employer Direct
              </Button>
              <Button
                type="button"
                variant={tab === 'saved' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setTab('saved');
                  setPage(1);
                }}
              >
                <BookmarkCheck className="h-4 w-4" />
                Saved Jobs
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
                {WORK_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setWorkMode(mode);
                      setPage(1);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      workMode === mode
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {tab !== 'recommended' && (
                <select
                  aria-label="Sort jobs"
                  value={sortMode}
                  onChange={(e) => {
                    setSortMode(e.target.value as 'best_match' | 'newest');
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-white/12 bg-[#131722] px-2.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="best_match">Sort: Best Skill Match</option>
                  <option value="newest">Sort: Newest First</option>
                </select>
              )}
            </div>
          </div>

          <form onSubmit={handleFilterSubmit} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6 relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, company, or skill..."
                className="pl-10"
              />
            </div>
            <div className="sm:col-span-4 relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Location (e.g., Remote, India)"
                className="pl-10"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="secondary" className="w-full">
                Filter
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium text-slate-500 mr-1">Quick Cities:</span>
            {INDIA_LOCATIONS.map((city) => {
              const active =
                (city === 'All' && !appliedLocation) ||
                appliedLocation.toLowerCase() === city.toLowerCase();
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    const next = city === 'All' ? '' : city;
                    setLocationInput(next);
                    setAppliedLocation(next);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/35'
                      : 'bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:text-white'
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
          <span>Finding matching jobs...</span>
        </div>
      ) : error ? (
        <Alert variant="error">{getErrorMessage(error, 'Could not load jobs.')}</Alert>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-4">
            <p className="text-sm text-slate-400">
              {tab === 'saved'
                ? 'No saved jobs yet. Bookmark any job from the All Jobs tab.'
                : tab === 'recommended' && candidateSkills.length === 0
                  ? 'Upload your resume or add skills in My Profile to see jobs matched specifically to you.'
                  : 'No jobs found matching your filters. Try clearing filters or click "Sync Live Jobs".'}
            </p>
            {tab === 'recommended' && (
              <div className="flex justify-center gap-2">
                {candidateSkills.length === 0 ? (
                  <Link to="/resume-analyzer">
                    <Button size="sm">Upload Resume</Button>
                  </Link>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setTab('all')}>
                    View All Jobs
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4">
            {jobs.map((job) => {
              const matchedSet = new Set((job.matchedSkills ?? []).map((s) => s.toLowerCase()));
              const isTracked = Boolean(trackedJobIds[job.id]);

              return (
                <Card
                  key={job.id}
                  className="hover:border-white/20 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base text-white">{job.title}</CardTitle>
                          {job.source === 'company-direct' && (
                            <Badge variant="emerald">Verified Employer</Badge>
                          )}
                          {job.isNew && <Badge variant="violet">New</Badge>}
                          {job.matchScore !== null && (
                            <Badge variant="emerald">
                              {job.matchScore}% {job.matchSource === 'ai' ? 'AI Match' : 'Skill Match'}
                            </Badge>
                          )}
                          {job.hasApplied && (
                            <Badge variant="blue">
                              <Check className="h-3 w-3 mr-1" />
                              Applied
                            </Badge>
                          )}
                        </div>
                        <CardDescription className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-slate-500" />
                            {job.company}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-slate-500" />
                            {job.location}
                          </span>
                          {job.workMode && <Badge variant="neutral">{job.workMode}</Badge>}
                          {job.salaryText && (
                            <span className="text-amber-400 font-medium">{job.salaryText}</span>
                          )}
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={toggleSaveMutation.isPending}
                          onClick={() =>
                            toggleSaveMutation.mutate({ jobId: job.id, isSaved: job.isSaved })
                          }
                        >
                          {job.isSaved ? (
                            <>
                              <BookmarkCheck className="h-4 w-4 text-blue-400" />
                              Saved
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-4 w-4" />
                              Save
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={trackMutation.isPending || isTracked}
                          onClick={() =>
                            trackMutation.mutate({
                              id: job.id,
                              company: job.company,
                              title: job.title,
                              salaryText: job.salaryText,
                              applyUrl: job.applyUrl,
                            })
                          }
                        >
                          {isTracked ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-400" />
                              Tracked
                            </>
                          ) : (
                            <>
                              <Briefcase className="h-4 w-4" />
                              Track
                            </>
                          )}
                        </Button>

                        <Button
                          size="sm"
                          variant={job.hasApplied ? 'secondary' : 'primary'}
                          disabled={Boolean(job.hasApplied)}
                          onClick={() => setApplyingJob(job)}
                        >
                          {job.hasApplied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Applied
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              Easy Apply
                            </>
                          )}
                        </Button>

                        <Link to={`/jobs/${job.id}`}>
                          <Button size="sm" variant="outline">Details</Button>
                        </Link>

                        {job.source !== 'company-direct' && (
                          <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="sm" aria-label="Open external posting" title="Open external site">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </a>
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-0 space-y-3">
                    {expandedDescIds[job.id] && (
                      <p className="text-sm text-slate-300 whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed">
                        {job.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {(job.matchedSkills?.length || job.requiredSkills.length > 0) ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {job.matchedSkills?.slice(0, 5).map((skill) => (
                            <Badge key={`matched-${skill}`} variant="emerald">
                              <Check className="h-3 w-3 mr-1" />
                              {skill}
                            </Badge>
                          ))}
                          {job.requiredSkills
                            .filter((skill) => !matchedSet.has(skill.toLowerCase()))
                            .slice(0, 6)
                            .map((skill) => (
                              <Badge key={skill} variant="neutral">
                                {skill}
                              </Badge>
                            ))}
                        </div>
                      ) : (
                        <span />
                      )}

                      {job.description && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDescIds((prev) => ({
                              ...prev,
                              [job.id]: !prev[job.id],
                            }))
                          }
                          aria-expanded={Boolean(expandedDescIds[job.id])}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer shrink-0"
                        >
                          {expandedDescIds[job.id] ? (
                            <>
                              Show less
                              <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Read more
                              <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} jobs)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {applyingJob && (
        <EasyApplyModal
          job={applyingJob}
          onClose={() => setApplyingJob(null)}
          onSuccess={(deliveredToRecruiter) =>
            setSyncNotice({
              type: 'success',
              text: deliveredToRecruiter
                ? `Application & resume submitted directly to ${applyingJob.company}'s Recruiter ATS!`
                : `Application submitted & saved in My Applications for ${applyingJob.title}.`,
            })
          }
        />
      )}
    </div>
  );
}
