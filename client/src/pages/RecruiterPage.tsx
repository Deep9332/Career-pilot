import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Plus,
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
  ApplicationStatus,
  RecruiterApplicantItem,
  RecruiterDashboardResponse,
} from '@/types';

const statusBadgeVariant: Record<ApplicationStatus, 'blue' | 'amber' | 'violet' | 'emerald' | 'rose'> = {
  APPLIED: 'blue',
  SHORTLISTED: 'amber',
  INTERVIEW: 'violet',
  SELECTED: 'emerald',
  REJECTED: 'rose',
};

export function RecruiterPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'applicants' | 'jobs' | 'company'>('applicants');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [jobFilter, setJobFilter] = useState<string>('ALL');
  const [selectedApplicant, setSelectedApplicant] = useState<RecruiterApplicantItem | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Post job modal state
  const [showPostModal, setShowPostModal] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('Bengaluru, India');
  const [workMode, setWorkMode] = useState<'On-site' | 'Hybrid' | 'Remote'>('On-site');
  const [salaryText, setSalaryText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [description, setDescription] = useState('');

  // Company profile state
  const [companyName, setCompanyName] = useState('');
  const [companyLocation, setCompanyLocation] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [companySize, setCompanySize] = useState('');
  const [companyDesc, setCompanyDesc] = useState('');
  const [profileInitialized, setProfileInitialized] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['recruiter', 'dashboard'],
    queryFn: async () => {
      const res = await api.get<RecruiterDashboardResponse>('/api/recruiter/dashboard');
      return res.data;
    },
  });

  if (data && !profileInitialized) {
    setCompanyName(data.recruiterProfile.companyName || '');
    setCompanyLocation(data.recruiterProfile.companyLocation || '');
    setCompanyWebsite(data.recruiterProfile.companyWebsite || '');
    setIndustry(data.recruiterProfile.industry || '');
    setCompanySize(data.recruiterProfile.companySize || '');
    setCompanyDesc(data.recruiterProfile.description || '');
    setProfileInitialized(true);
  }

  const postJobMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/api/recruiter/jobs', {
        title: title.trim(),
        location: location.trim(),
        workMode,
        salaryText: salaryText.trim() || undefined,
        requiredSkills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: description.trim(),
      });
      return res.data;
    },
    onSuccess: () => {
      setShowPostModal(false);
      setTitle('');
      setSalaryText('');
      setSkillsText('');
      setDescription('');
      setNotice({ type: 'success', text: 'Job published live to Find Jobs with Direct Easy Apply.' });
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not publish job.') });
    },
  });

  const toggleJobMutation = useMutation({
    mutationFn: async (params: { id: string; isActive: boolean }) => {
      await api.patch(`/api/recruiter/jobs/${params.id}`, { isActive: params.isActive });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const deleteJobMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/recruiter/jobs/${id}`);
    },
    onSuccess: () => {
      setNotice({ type: 'success', text: 'Job listing deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const updateApplicantMutation = useMutation({
    mutationFn: async (params: { id: string; status: ApplicationStatus }) => {
      await api.patch(`/api/recruiter/applications/${params.id}`, { status: params.status });
    },
    onSuccess: (_data, vars) => {
      setNotice({
        type: 'success',
        text: `Candidate moved to ${vars.status}. Notification & email alert sent to applicant.`,
      });
      if (selectedApplicant?.id === vars.id) {
        setSelectedApplicant({ ...selectedApplicant, status: vars.status });
      }
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'dashboard'] });
    },
    onError: (err) => {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Failed to update applicant status.') });
    },
  });

  const saveCompanyMutation = useMutation({
    mutationFn: async () => {
      await api.put('/api/recruiter/profile', {
        companyName: companyName.trim(),
        companyLocation: companyLocation.trim(),
        companyWebsite: companyWebsite.trim(),
        industry: industry.trim(),
        companySize: companySize.trim(),
        description: companyDesc.trim(),
      });
    },
    onSuccess: () => {
      setNotice({ type: 'success', text: 'Company profile updated.' });
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'dashboard'] });
    },
    onError: (err) => {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not update company profile.') });
    },
  });

  function handlePostJobSubmit(e: FormEvent) {
    e.preventDefault();
    postJobMutation.mutate();
  }

  function handleCompanySubmit(e: FormEvent) {
    e.preventDefault();
    saveCompanyMutation.mutate();
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400 py-10">
        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
        <span>Loading Recruiter ATS Portal...</span>
      </div>
    );
  }

  if (error || !data) {
    return <Alert variant="error">{getErrorMessage(error, 'Unable to load Recruiter Portal.')}</Alert>;
  }

  const filteredApplications = data.applications.filter((app) => {
    const statusOk = statusFilter === 'ALL' || app.status === statusFilter;
    const jobOk = jobFilter === 'ALL' || app.jobId === jobFilter;
    return statusOk && jobOk;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
              <Building2 className="h-6 w-6 text-blue-400" />
              {data.recruiterProfile.companyName}
            </h1>
            {data.recruiterProfile.companyLocation && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-xs text-slate-300">
                <MapPin className="h-3 w-3 text-blue-400" />
                {data.recruiterProfile.companyLocation}
              </span>
            )}
            <Badge variant="emerald">Verified Employer</Badge>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Post local India &amp; remote openings, receive direct Easy Apply resumes, and shortlist candidates.
          </p>
        </div>

        <Button onClick={() => setShowPostModal(true)}>
          <Plus className="h-4 w-4" />
          Post New Job
        </Button>
      </div>

      {notice && <Alert variant={notice.type === 'error' ? 'error' : 'success'}>{notice.text}</Alert>}

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active Jobs Posted</span>
              <Briefcase className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {data.overview.activeJobs}{' '}
              <span className="text-sm font-normal text-slate-500">/ {data.overview.totalJobs}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Direct Applicants</span>
              <Users className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{data.overview.totalApplications}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Shortlisted / Interviews</span>
              <UserCheck className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {data.overview.shortlistedCount + data.overview.interviewCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Offers / Selected</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{data.overview.selectedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
        <Button
          size="sm"
          variant={tab === 'applicants' ? 'primary' : 'outline'}
          onClick={() => setTab('applicants')}
        >
          Applicant ATS ({data.applications.length})
        </Button>
        <Button
          size="sm"
          variant={tab === 'jobs' ? 'primary' : 'outline'}
          onClick={() => setTab('jobs')}
        >
          Posted Jobs ({data.jobs.length})
        </Button>
        <Button
          size="sm"
          variant={tab === 'company' ? 'primary' : 'outline'}
          onClick={() => setTab('company')}
        >
          Company Profile
        </Button>
      </div>

      {tab === 'applicants' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <select
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              className="flex h-9 rounded-xl border border-white/[0.12] bg-[#181D2A] px-3 text-xs text-white"
            >
              <option value="ALL">All Posted Jobs</option>
              {data.jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j._count.applications})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApplicationStatus)}
              className="flex h-9 rounded-xl border border-white/[0.12] bg-[#181D2A] px-3 text-xs text-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="APPLIED">Applied</option>
              <option value="SHORTLISTED">Shortlisted</option>
              <option value="INTERVIEW">Interview</option>
              <option value="SELECTED">Selected</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {filteredApplications.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-2">
                <Users className="mx-auto h-7 w-7 text-slate-500" />
                <p className="text-sm font-medium text-white">No applicants matching this filter yet.</p>
                <p className="text-xs text-slate-400">
                  Post a local India or remote role — candidates can submit resumes directly in 1 click.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredApplications.map((app) => (
                <Card key={app.id} className="hover:border-white/20 transition-colors">
                  <CardContent className="pt-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-base text-white">{app.candidate.name}</span>
                        <Badge variant={statusBadgeVariant[app.status]}>{app.status}</Badge>
                        {app.matchScore !== null && (
                          <Badge variant="emerald">{app.matchScore}% Skill Match</Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        Applied for <strong className="text-slate-200">{app.roleTitle}</strong> ·{' '}
                        {app.candidate.email}
                        {app.candidate.location ? ` · ${app.candidate.location}` : ''}
                      </p>
                      {app.candidate.headline && (
                        <p className="text-xs text-slate-300">{app.candidate.headline}</p>
                      )}
                      {app.candidate.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {app.candidate.skills.slice(0, 7).map((s) => (
                            <Badge key={s} variant="neutral">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedApplicant(app)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Resume
                      </Button>

                      <select
                        value={app.status}
                        disabled={updateApplicantMutation.isPending}
                        onChange={(e) =>
                          updateApplicantMutation.mutate({
                            id: app.id,
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        aria-label={`Change status for ${app.candidate.name}`}
                        className="h-9 rounded-xl border border-white/[0.12] bg-[#181D2A] px-2.5 text-xs text-white"
                      >
                        <option value="APPLIED">Applied</option>
                        <option value="SHORTLISTED">Shortlist</option>
                        <option value="INTERVIEW">Move to Interview</option>
                        <option value="SELECTED">Select / Offer</option>
                        <option value="REJECTED">Reject</option>
                      </select>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Company Job Listings ({data.jobs.length})</CardTitle>
            <CardDescription>
              All jobs published here appear immediately in Find Jobs with 1-Click Direct Easy Apply.
            </CardDescription>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-slate-400">
                <tr>
                  <th className="px-4 py-3">Role &amp; Location</th>
                  <th className="px-4 py-3">Work Mode</th>
                  <th className="px-4 py-3">Applicants</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {data.jobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                      No jobs posted yet. Click &quot;Post New Job&quot; to publish your first opening.
                    </td>
                  </tr>
                ) : (
                  data.jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{j.title}</p>
                        <p className="text-xs text-slate-400">
                          {j.location} {j.salaryText ? `· ${j.salaryText}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{j.workMode || 'On-site'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-200 font-medium">
                        {j._count.applications}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={j.isActive ? 'emerald' : 'neutral'}>
                          {j.isActive ? 'Live' : 'Paused'}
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
                          {j.isActive ? 'Pause' : 'Activate'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteJobMutation.mutate(j.id)}
                          aria-label={`Delete job ${j.title}`}
                        >
                          <Trash2 className="h-4 w-4 text-rose-400" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'company' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base">Company Details &amp; Location</CardTitle>
            <CardDescription>
              Displayed beside your company name across Find Jobs and candidate applications.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCompanySubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="rec-company-name">Company Name</Label>
                  <Input
                    id="rec-company-name"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="rec-company-loc">City / Office Address</Label>
                  <Input
                    id="rec-company-loc"
                    value={companyLocation}
                    onChange={(e) => setCompanyLocation(e.target.value)}
                    placeholder="e.g., Koramangala, Bengaluru, India"
                    required
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="rec-industry">Industry</Label>
                  <Input
                    id="rec-industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g., Fintech / SaaS"
                  />
                </div>
                <div>
                  <Label htmlFor="rec-size">Company Size</Label>
                  <Input
                    id="rec-size"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    placeholder="e.g., 50-200"
                  />
                </div>
                <div>
                  <Label htmlFor="rec-web">Website</Label>
                  <Input
                    id="rec-web"
                    type="url"
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                    placeholder="https://company.com"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="rec-desc">About Company</Label>
                <textarea
                  id="rec-desc"
                  rows={3}
                  value={companyDesc}
                  onChange={(e) => setCompanyDesc(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0E1117] px-3.5 py-2.5 text-sm text-white"
                  placeholder="Describe your company culture, products, and hiring focus..."
                />
              </div>
              <Button type="submit" disabled={saveCompanyMutation.isPending}>
                {saveCompanyMutation.isPending ? 'Saving...' : 'Save Company Profile'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Post New Job Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto border-white/[0.12] bg-[#131722]">
            <CardHeader className="flex flex-row items-center justify-between border-b border-white/[0.08]">
              <div>
                <CardTitle>Post New Job (Direct In-App Apply)</CardTitle>
                <CardDescription>
                  Publish an India local or remote role straight to candidates.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handlePostJobSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="post-title">Job Title</Label>
                  <Input
                    id="post-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Full Stack Engineer (React & Node.js)"
                    required
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="post-loc">City / Location</Label>
                    <Input
                      id="post-loc"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g., Bengaluru, India"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="post-mode">Work Mode</Label>
                    <select
                      id="post-mode"
                      value={workMode}
                      onChange={(e) => setWorkMode(e.target.value as 'On-site' | 'Hybrid' | 'Remote')}
                      className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#181D2A] px-3 text-sm text-white"
                    >
                      <option value="On-site">On-site (Local India Office)</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Remote">Remote</option>
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="post-sal">Salary Package (optional)</Label>
                    <Input
                      id="post-sal"
                      value={salaryText}
                      onChange={(e) => setSalaryText(e.target.value)}
                      placeholder="e.g., ₹8 - 14 LPA"
                    />
                  </div>
                  <div>
                    <Label htmlFor="post-skills">Required Skills (comma-separated)</Label>
                    <Input
                      id="post-skills"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="React, TypeScript, Node.js, SQL"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="post-desc">Job Description</Label>
                  <textarea
                    id="post-desc"
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Responsibilities, minimum experience, and tech stack..."
                    className="w-full rounded-xl border border-white/[0.12] bg-[#0E1117] px-3.5 py-2.5 text-sm text-white"
                    required
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowPostModal(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={postJobMutation.isPending}>
                    {postJobMutation.isPending ? 'Publishing...' : 'Publish Job'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Candidate Resume & Review Drawer Modal */}
      {selectedApplicant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-white/[0.12] bg-[#131722]">
            <CardHeader className="flex flex-row items-start justify-between border-b border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>{selectedApplicant.candidate.name}</CardTitle>
                  <Badge variant={statusBadgeVariant[selectedApplicant.status]}>
                    {selectedApplicant.status}
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  {selectedApplicant.roleTitle} · {selectedApplicant.candidate.email}
                  {selectedApplicant.candidate.location
                    ? ` · ${selectedApplicant.candidate.location}`
                    : ''}
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApplicant(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">
              {selectedApplicant.coverLetterDraft && (
                <div className="rounded-xl border border-blue-500/20 bg-blue-950/20 p-4 space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                    Candidate Cover Note
                  </p>
                  <p className="whitespace-pre-line text-sm text-slate-200 leading-relaxed">
                    {selectedApplicant.coverLetterDraft}
                  </p>
                </div>
              )}

              {selectedApplicant.resume ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <FileText className="h-4 w-4 text-blue-400" />
                      Attached Resume: {selectedApplicant.resume.fileName}
                    </span>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0E1117] p-4 max-h-64 overflow-y-auto whitespace-pre-line text-xs text-slate-300 leading-relaxed">
                    {selectedApplicant.resume.extractedText}
                  </div>
                </div>
              ) : (
                <Alert variant="info">
                  Candidate applied with profile summary (no PDF resume attached).
                </Alert>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/[0.08]">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    updateApplicantMutation.mutate({
                      id: selectedApplicant.id,
                      status: 'SHORTLISTED',
                    })
                  }
                >
                  Shortlist
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    updateApplicantMutation.mutate({
                      id: selectedApplicant.id,
                      status: 'INTERVIEW',
                    })
                  }
                >
                  Move to Interview
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    updateApplicantMutation.mutate({
                      id: selectedApplicant.id,
                      status: 'SELECTED',
                    })
                  }
                >
                  Select / Offer
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
