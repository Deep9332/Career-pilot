import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Lightbulb,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsUp,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, getErrorMessage } from '@/lib/api';
import type { ResumeItem } from '@/types';

function formatFieldNames(fields?: string[]): string {
  if (!fields || fields.length === 0) return '';
  const labels: Record<string, string> = {
    skills: 'Skills',
    headline: 'Headline',
    location: 'Location',
    preferredLocations: 'Preferred Locations',
    experienceYears: 'Years of Experience',
    experienceSummary: 'Experience Summary',
    preferredRoles: 'Preferred Roles',
    education: 'Education',
  };
  return fields.map((f) => labels[f] || f).join(', ');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResumeAnalyzerPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [expandedTextId, setExpandedTextId] = useState<string | null>(null);
  const [targetRole, setTargetRole] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const { data: resumes = [], isLoading, error } = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => {
      const res = await api.get<{ resumes: ResumeItem[] }>('/api/resume');
      return res.data.resumes;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{
        resume: ResumeItem;
        autoSynced?: {
          addedSkillsCount: number;
          updatedFields: string[];
          analysisMode: 'ai' | 'keyword';
        };
      }>('/api/resume/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (data) => {
      setUploadError(null);
      const synced = data.autoSynced;
      const skillCount = data.resume.extractedSkills.length;
      const fieldSummary = formatFieldNames(synced?.updatedFields);
      const addedText = fieldSummary
        ? ` Auto-filled My Profile (${fieldSummary}).`
        : skillCount > 0
          ? ' Profile is already synced with your resume.'
          : '';
      setActionMessage({
        type: 'success',
        text: `Resume uploaded & analyzed (${skillCount} skills detected).${addedText}`,
      });
      void queryClient.invalidateQueries({ queryKey: ['resumes'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setUploadError(getErrorMessage(err, 'Failed to upload PDF resume.'));
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async (resumeId: string) => {
      const res = await api.post<{
        resume: ResumeItem;
        autoSynced?: {
          addedSkillsCount: number;
          updatedFields: string[];
          analysisMode: 'ai' | 'keyword';
        };
      }>('/api/resume/analyze', {
        resumeId,
        targetRole: targetRole.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      const fieldSummary = formatFieldNames(data.autoSynced?.updatedFields);
      setActionMessage({
        type: 'success',
        text: fieldSummary
          ? `Resume analysis completed & auto-filled My Profile (${fieldSummary}).`
          : 'Resume analysis completed and synced with your profile.',
      });
      void queryClient.invalidateQueries({ queryKey: ['resumes'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setActionMessage({
        type: 'error',
        text: getErrorMessage(err, 'Unable to analyze resume.'),
      });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (resumeId: string) => {
      const res = await api.post<{ addedCount: number; updatedFields?: string[] }>(
        `/api/resume/${resumeId}/sync-skills`
      );
      return res.data;
    },
    onSuccess: (data) => {
      const fieldSummary = formatFieldNames(data.updatedFields);
      setActionMessage({
        type: 'success',
        text: fieldSummary
          ? `Synced resume details to My Profile (${fieldSummary}).`
          : 'All resume details (skills, education, summary & location) are already in My Profile.',
      });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setActionMessage({
        type: 'error',
        text: getErrorMessage(err, 'Could not sync skills to profile.'),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/resume/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resumes'] });
    },
  });

  function handleSelectedFile(file: File | undefined) {
    if (!file) return;
    setUploadError(null);
    setActionMessage(null);

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Please select a valid PDF file (.pdf).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds the 5 MB size limit.');
      return;
    }

    uploadMutation.mutate(file);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    handleSelectedFile(e.target.files?.[0]);
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    handleSelectedFile(e.dataTransfer.files?.[0]);
  }

  const activeResume = resumes.find((r) => r.isActive) ?? resumes[0] ?? null;
  const hasAnalysis = Boolean(
    activeResume &&
      (activeResume.extractedSkills.length > 0 ||
        activeResume.strengths.length > 0 ||
        activeResume.missingInfo.length > 0 ||
        activeResume.suggestions.length > 0)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Resume Analyzer</h1>
        <p className="text-sm text-slate-400">
          Upload your PDF resume, extract skills, identify missing details, and sync skills to your
          profile.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload PDF Resume</CardTitle>
          <CardDescription>
            Accepted format: text-based PDF up to 5 MB. Stored privately for your account only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {uploadError && <Alert variant="error">{uploadError}</Alert>}
          {actionMessage && (
            <Alert variant={actionMessage.type === 'error' ? 'error' : 'success'}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{actionMessage.text}</span>
                {actionMessage.type === 'success' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to="/profile">
                      <Button size="sm" variant="outline">
                        Check My Profile
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Link to="/jobs">
                      <Button size="sm" variant="secondary">
                        <Search className="h-3.5 w-3.5" />
                        View Matching Jobs
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </Alert>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 cursor-pointer ${
              dragActive
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-white/12 bg-white/[0.02] hover:border-blue-500/50 hover:bg-white/[0.04]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400 shadow-[0_0_16px_rgba(37,99,235,0.2)]">
              {uploadMutation.isPending ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-white">
              {uploadMutation.isPending
                ? 'Uploading and extracting PDF text...'
                : 'Drop your PDF resume here, or click to browse'}
            </p>
            <p className="mt-1 text-xs text-slate-400">PDF only, maximum 5 MB</p>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
          <span>Loading uploaded resumes...</span>
        </div>
      ) : error ? (
        <Alert variant="error">{getErrorMessage(error, 'Unable to load resumes.')}</Alert>
      ) : resumes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-400">
            No resume uploaded yet. Upload your PDF above to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {activeResume && (
            <Card className="border-blue-500/30 shadow-[0_4px_24px_rgba(37,99,235,0.12)]">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base text-white">{activeResume.fileName}</CardTitle>
                      <Badge variant="blue">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Active
                      </Badge>
                    </div>
                    <CardDescription>
                      {formatBytes(activeResume.fileSizeBytes)} · Extracted{' '}
                      {activeResume.extractedText.length.toLocaleString()} characters
                    </CardDescription>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="Optional target role (e.g., Backend Engineer)"
                    className="w-64 h-9 text-xs"
                  />
                  <Button
                    size="sm"
                    disabled={analyzeMutation.isPending}
                    onClick={() => {
                      setActionMessage(null);
                      analyzeMutation.mutate(activeResume.id);
                    }}
                  >
                    {analyzeMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        {hasAnalysis ? 'Re-analyze' : 'Analyze Resume'}
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>
            </Card>
          )}

          {activeResume && hasAnalysis && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      Extracted Skills ({activeResume.extractedSkills.length})
                    </CardTitle>
                    <CardDescription>
                      Skills detected directly from your uploaded resume.
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={syncMutation.isPending}
                    onClick={() => syncMutation.mutate(activeResume.id)}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`}
                    />
                    Sync to Profile
                  </Button>
                </CardHeader>
                <CardContent>
                  {activeResume.extractedSkills.length === 0 ? (
                    <p className="text-sm text-slate-400">No distinct skills detected.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeResume.extractedSkills.map((skill) => (
                        <Badge key={skill} variant="blue">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ThumbsUp className="h-4 w-4 text-emerald-400" />
                    Strengths
                  </CardTitle>
                  <CardDescription>What stands out in your resume.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                    {activeResume.strengths.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    Missing Information
                  </CardTitle>
                  <CardDescription>Gaps or details worth adding.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                    {activeResume.missingInfo.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Lightbulb className="h-4 w-4 text-blue-400" />
                    Improvement Suggestions
                  </CardTitle>
                  <CardDescription>Actionable steps to strengthen your resume.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                    {activeResume.suggestions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Uploaded Resumes ({resumes.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-white/[0.06]">
              {resumes.map((resume) => {
                const isExpanded = expandedTextId === resume.id;
                return (
                  <div key={resume.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            {resume.fileName}
                          </span>
                          {resume.isActive && <Badge variant="violet">Active</Badge>}
                        </div>
                        <p className="text-xs text-slate-400">
                          {formatBytes(resume.fileSizeBytes)} · Uploaded{' '}
                          {new Date(resume.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setExpandedTextId(isExpanded ? null : resume.id)
                          }
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-4 w-4" />
                              Hide text
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-4 w-4" />
                              Preview text
                            </>
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(resume.id)}
                          aria-label={`Delete ${resume.fileName}`}
                        >
                          <Trash2 className="h-4 w-4 text-rose-400" />
                        </Button>
                      </div>
                    </div>

                    {isExpanded && (
                      <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/40 p-3.5 text-xs text-slate-300 font-mono">
                        {resume.extractedText}
                      </pre>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
