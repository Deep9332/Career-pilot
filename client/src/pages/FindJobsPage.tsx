import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, getErrorMessage } from '@/lib/api';
import type { JobsListResponse, SyncJobsResponse } from '@/types';

export function FindJobsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'all' | 'saved'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedLocation, setAppliedLocation] = useState('');
  const [matchPreferences, setMatchPreferences] = useState(false);
  const [page, setPage] = useState(1);
  const [syncNotice, setSyncNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['jobs', tab, appliedSearch, appliedLocation, matchPreferences, page],
    queryFn: async () => {
      const res = await api.get<JobsListResponse>('/api/jobs', {
        params: {
          search: appliedSearch || undefined,
          location: appliedLocation || undefined,
          savedOnly: tab === 'saved' ? 'true' : 'false',
          matchPreferences: matchPreferences ? 'true' : 'false',
          page,
          limit: 10,
        },
      });
      return res.data;
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<SyncJobsResponse>('/api/jobs/sync', {
        query: appliedSearch || undefined,
      });
      return res.data;
    },
    onSuccess: (result) => {
      setSyncNotice({
        type: 'success',
        text: `Synced ${result.fetchedCount} jobs from ${result.provider} (${result.newCount} new).`,
      });
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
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
            Discover jobs from connected legal job APIs, bookmark roles, and check compatibility.
          </p>
        </div>

        <Button
          onClick={() => {
            setSyncNotice(null);
            syncMutation.mutate();
          }}
          disabled={syncMutation.isPending}
        >
          <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
          {syncMutation.isPending ? 'Syncing jobs...' : 'Sync Jobs'}
        </Button>
      </div>

      {syncNotice && (
        <Alert variant={syncNotice.type === 'error' ? 'error' : 'success'}>
          {syncNotice.text}
        </Alert>
      )}

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex gap-2">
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

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={matchPreferences}
                onChange={(e) => {
                  setMatchPreferences(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded accent-[#6C63FF]"
              />
              Filter by my profile preferences
            </label>
          </div>

          <form onSubmit={handleFilterSubmit} className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6 relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, company, or keyword..."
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
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
          <span>Loading jobs...</span>
        </div>
      ) : error ? (
        <Alert variant="error">{getErrorMessage(error, 'Could not load jobs.')}</Alert>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <p className="text-sm text-slate-400">
              {tab === 'saved'
                ? 'No saved jobs yet. Bookmark any job from the All Jobs tab.'
                : 'No jobs found matching your filters. Click "Sync Jobs" to fetch fresh listings.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4">
            {jobs.map((job) => (
              <Card key={job.id} className="hover:border-white/20 transition-all duration-200 hover:-translate-y-0.5">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base text-white">{job.title}</CardTitle>
                        {job.isNew && <Badge variant="violet">New</Badge>}
                        {job.matchScore !== null && (
                          <Badge variant="emerald">{job.matchScore}% Match</Badge>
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
                        {job.salaryText && <span className="text-amber-400 font-medium">{job.salaryText}</span>}
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-2">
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
                            <BookmarkCheck className="h-4 w-4 text-violet-400" />
                            Saved
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-4 w-4" />
                            Save
                          </>
                        )}
                      </Button>

                      <Link to={`/jobs/${job.id}`}>
                        <Button size="sm">Details</Button>
                      </Link>

                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button variant="ghost" size="sm" aria-label="Apply externally">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </a>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-0 space-y-3">
                  <p className="text-sm text-slate-300 line-clamp-2 leading-relaxed">{job.description}</p>
                  {job.requiredSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {job.requiredSkills.slice(0, 8).map((skill) => (
                        <Badge key={skill} variant="neutral">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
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
    </div>
  );
}

