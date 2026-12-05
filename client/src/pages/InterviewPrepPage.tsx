import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  MapPin,
  MessageSquareCode,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getErrorMessage } from '@/lib/api';
import type {
  AnswerEvaluation,
  InterviewItem,
  InterviewPrepData,
  InterviewStatus,
  PrepQuestionItem,
} from '@/types';

const statusBadgeVariant: Record<InterviewStatus, 'violet' | 'emerald' | 'rose'> = {
  SCHEDULED: 'violet',
  COMPLETED: 'emerald',
  CANCELLED: 'rose',
};

export function InterviewPrepPage() {
  const queryClient = useQueryClient();

  // Schedule interview form state with smart defaults
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [roundName, setRoundName] = useState('Technical Round 1');
  const [scheduleDate, setScheduleDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Prep generator state
  const [selectedInterviewId, setSelectedInterviewId] = useState<string>('');
  const [prepCompany, setPrepCompany] = useState('');
  const [prepRole, setPrepRole] = useState('');
  const [prepRound, setPrepRound] = useState('');
  const [activeTab, setActiveTab] = useState<'hr' | 'technical' | 'role'>('technical');
  const [prepData, setPrepData] = useState<InterviewPrepData | null>(null);
  const [prepError, setPrepError] = useState<string | null>(null);

  // Practice mode state per question key
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [evalMap, setEvalMap] = useState<Record<string, AnswerEvaluation>>({});
  const [evaluatingKey, setEvaluatingKey] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  const { data: interviews = [], isLoading } = useQuery({
    queryKey: ['interviews'],
    queryFn: async () => {
      const res = await api.get<{ interviews: InterviewItem[] }>('/api/interviews');
      return res.data.interviews;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const combinedDateTime = `${scheduleDate}T${scheduleTime || '10:00'}:00`;
      const dateObj = new Date(combinedDateTime);
      if (isNaN(dateObj.getTime())) {
        throw new Error('Please enter a valid date and time.');
      }
      const res = await api.post<{ interview: InterviewItem }>('/api/interviews', {
        company,
        roleTitle,
        roundName,
        scheduledAt: dateObj.toISOString(),
        notes: notes.trim() || null,
      });
      return res.data.interview;
    },
    onSuccess: (created) => {
      setCompany('');
      setRoleTitle('');
      setNotes('');
      setScheduleError(null);
      setSelectedInterviewId(created.id);
      setPrepCompany(created.company);
      setPrepRole(created.roleTitle);
      setPrepRound(created.roundName);
      void queryClient.invalidateQueries({ queryKey: ['interviews'] });
    },
    onError: (err) => {
      setScheduleError(getErrorMessage(err, 'Failed to schedule interview.'));
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (params: { id: string; status: InterviewStatus }) => {
      await api.put(`/api/interviews/${params.id}`, { status: params.status });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['interviews'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/interviews/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['interviews'] });
    },
  });

  const generatePrepMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ prep: InterviewPrepData }>('/api/interviews/generate-prep', {
        interviewId: selectedInterviewId || undefined,
        company: prepCompany.trim() || undefined,
        roleTitle: prepRole.trim() || undefined,
        roundName: prepRound.trim() || undefined,
      });
      return res.data.prep;
    },
    onSuccess: (prep) => {
      setPrepError(null);
      setPrepData(prep);
      setRevealedMap({});
      void queryClient.invalidateQueries({ queryKey: ['interviews'] });
    },
    onError: (err) => {
      setPrepError(getErrorMessage(err, 'Could not generate practice questions.'));
    },
  });

  async function handleEvaluateAnswer(key: string, question: string) {
    const userAnswer = answersMap[key]?.trim();
    if (!userAnswer || userAnswer.length < 5) {
      setEvalError('Write at least a short answer before requesting feedback.');
      return;
    }

    setEvalError(null);
    setEvaluatingKey(key);
    try {
      const res = await api.post<{ evaluation: AnswerEvaluation }>(
        '/api/interviews/evaluate-answer',
        {
          question,
          userAnswer,
          roleTitle: prepRole.trim() || 'Software Developer',
          company: prepCompany.trim() || undefined,
        }
      );
      setEvalMap((prev) => ({ ...prev, [key]: res.data.evaluation }));
    } catch (err) {
      setEvalError(getErrorMessage(err, 'Unable to evaluate answer.'));
    } finally {
      setEvaluatingKey(null);
    }
  }

  function handleScheduleSubmit(e: FormEvent) {
    e.preventDefault();
    setScheduleError(null);
    if (!scheduleDate) {
      setScheduleError('Please choose an interview date.');
      return;
    }
    createMutation.mutate();
  }

  function selectInterviewForPrep(interview: InterviewItem) {
    setSelectedInterviewId(interview.id);
    setPrepCompany(interview.company);
    setPrepRole(interview.roleTitle);
    setPrepRound(interview.roundName);
    if (interview.prepQuestions) {
      setPrepData(interview.prepQuestions);
    }
  }

  const currentQuestions: PrepQuestionItem[] =
    prepData === null
      ? []
      : activeTab === 'technical'
        ? prepData.technicalQuestions
        : activeTab === 'hr'
          ? prepData.hrQuestions
          : prepData.roleQuestions;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Interview Preparation</h1>
        <p className="text-sm text-slate-400">
          Schedule interviews, generate HR &amp; technical questions, and get instant feedback on
          your practice answers.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Schedule Interview Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-white">
              <Calendar className="h-4 w-4 text-blue-400" />
              Schedule Interview
            </CardTitle>
            <CardDescription>
              Add upcoming rounds to receive automatic reminder alerts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleScheduleSubmit} className="space-y-3.5">
              {scheduleError && <Alert variant="error">{scheduleError}</Alert>}
              <div>
                <Label htmlFor="iv-company">Company</Label>
                <Input
                  id="iv-company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g., Google, Razorpay"
                  required
                />
              </div>
              <div>
                <Label htmlFor="iv-role">Role title</Label>
                <Input
                  id="iv-role"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g., Backend Engineer"
                  required
                />
              </div>
              <div>
                <Label htmlFor="iv-round">Round</Label>
                <Input
                  id="iv-round"
                  value={roundName}
                  onChange={(e) => setRoundName(e.target.value)}
                  placeholder="e.g., Technical Round 1"
                  required
                />
              </div>

              {/* Separate Date and Time for bulletproof usability */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="iv-date">Date</Label>
                  <Input
                    id="iv-date"
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="iv-time">Time</Label>
                  <Input
                    id="iv-time"
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="iv-notes">Notes (optional)</Label>
                <textarea
                  id="iv-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Meeting link, interviewer name, topics..."
                  className="w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                <Plus className="h-4 w-4" />
                {createMutation.isPending ? 'Saving...' : 'Add Interview'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Scheduled Interviews List */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base text-white">
              Scheduled &amp; Past Interviews ({interviews.length})
            </CardTitle>
            <CardDescription>
              Click &quot;Prepare&quot; on any round to load its context into the practice area.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12 gap-2 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                <span>Loading interviews...</span>
              </div>
            ) : interviews.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                No interviews scheduled yet. Fill out the form to schedule one.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {interviews.map((iv) => (
                  <div
                    key={iv.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-white">
                          {iv.roleTitle} — {iv.company}
                        </span>
                        {iv.prepQuestions?.companyInsight?.headquarters && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300">
                            <MapPin className="h-3 w-3 text-blue-400 shrink-0" />
                            {iv.prepQuestions.companyInsight.headquarters}
                          </span>
                        )}
                        <Badge variant={statusBadgeVariant[iv.status]}>{iv.status}</Badge>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {iv.roundName} · {new Date(iv.scheduledAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={iv.status}
                        onChange={(e) =>
                          updateStatusMutation.mutate({
                            id: iv.id,
                            status: e.target.value as InterviewStatus,
                          })
                        }
                        className="rounded-lg border border-white/[0.12] bg-[#181D2A] px-2.5 py-1 text-xs text-slate-200"
                      >
                        <option value="SCHEDULED">Scheduled</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => selectInterviewForPrep(iv)}
                      >
                        Prepare
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteMutation.mutate(iv.id)}
                        aria-label="Delete interview"
                      >
                        <Trash2 className="h-4 w-4 text-rose-400 hover:text-rose-300" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Practice Question Generator */}
      <Card className="border-blue-500/25 shadow-[0_4px_30px_rgba(37,99,235,0.12)]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-white">
            <MessageSquareCode className="h-5 w-5 text-blue-400" />
            Practice Question Generator &amp; AI Answer Evaluator
          </CardTitle>
          <CardDescription>
            Generate role-tailored HR, technical, and scenario questions, then test your own
            answers for instant scoring and actionable feedback.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {prepError && <Alert variant="error">{prepError}</Alert>}
          {evalError && <Alert variant="error">{evalError}</Alert>}

          <div className="grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <Label>Company</Label>
              <Input
                value={prepCompany}
                onChange={(e) => setPrepCompany(e.target.value)}
                placeholder="e.g., Swiggy"
              />
            </div>
            <div>
              <Label>Role Title</Label>
              <Input
                value={prepRole}
                onChange={(e) => setPrepRole(e.target.value)}
                placeholder="e.g., Full Stack Engineer"
              />
            </div>
            <div>
              <Label>Round (optional)</Label>
              <Input
                value={prepRound}
                onChange={(e) => setPrepRound(e.target.value)}
                placeholder="e.g., System Design"
              />
            </div>
            <Button
              disabled={generatePrepMutation.isPending}
              onClick={() => generatePrepMutation.mutate()}
              className="w-full"
            >
              {generatePrepMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Questions
                </>
              )}
            </Button>
          </div>

          {prepData && (
            <div className="space-y-5 pt-2">
              {prepData.companyInsight && (
                <div className="rounded-2xl border border-blue-500/25 bg-blue-950/20 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {prepData.companyInsight.companyName}
                      </span>
                      {prepData.companyInsight.headquarters && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-xs text-slate-200">
                          <MapPin className="h-3 w-3 text-blue-400 shrink-0" />
                          {prepData.companyInsight.headquarters}
                        </span>
                      )}
                      <Badge variant="blue">{prepData.companyInsight.industry}</Badge>
                    </div>
                    <Badge variant="emerald">{prepData.companyInsight.source}</Badge>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {prepData.companyInsight.summary}
                  </p>
                  {prepData.companyInsight.interviewFocus.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {prepData.companyInsight.interviewFocus.map((focus) => (
                        <span
                          key={focus}
                          className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300"
                        >
                          Focus: {focus}
                        </span>
                      ))}
                    </div>
                  )}
                  {prepData.companyInsight.webReferences &&
                    prepData.companyInsight.webReferences.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/[0.06]">
                        <span className="text-[11px] font-medium text-slate-400">
                          Web Sources:
                        </span>
                        {prepData.companyInsight.webReferences.map((ref) => (
                          <a
                            key={ref.url}
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 text-[11px] text-blue-300 hover:bg-blue-500/20 hover:text-blue-200 transition-colors"
                          >
                            {ref.title}
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
                <Button
                  size="sm"
                  variant={activeTab === 'technical' ? 'primary' : 'outline'}
                  onClick={() => setActiveTab('technical')}
                >
                  Technical ({prepData.technicalQuestions.length})
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'hr' ? 'primary' : 'outline'}
                  onClick={() => setActiveTab('hr')}
                >
                  HR ({prepData.hrQuestions.length})
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'role' ? 'primary' : 'outline'}
                  onClick={() => setActiveTab('role')}
                >
                  Role-Specific ({prepData.roleQuestions.length})
                </Button>
              </div>

              {/* Questions List with Ultra-Crisp Dark Theme Readability */}
              <div className="space-y-5">
                {currentQuestions.map((item, idx) => {
                  const key = `${activeTab}-${idx}`;
                  const isRevealed = Boolean(revealedMap[key]);
                  const evaluation = evalMap[key];

                  return (
                    <div
                      key={key}
                      className="rounded-2xl border border-white/[0.08] bg-[#181D2A] p-5 space-y-4 hover:border-white/[0.16] transition-all shadow-[0_4px_20px_rgba(0,0,0,0.25)]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <p className="font-semibold text-base text-white flex-1 leading-snug">
                          {idx + 1}. {item.question}
                        </p>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setRevealedMap((prev) => ({ ...prev, [key]: !isRevealed }))
                          }
                        >
                          {isRevealed ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-blue-400" />
                              Hide Sample
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5 text-blue-400" />
                              Reveal Sample
                            </>
                          )}
                        </Button>
                      </div>

                      {/* Focus Tip */}
                      <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 text-xs text-amber-300 w-fit">
                        <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span>Tip: {item.focusTip}</span>
                      </div>

                      {/* Sample Answer Card */}
                      {isRevealed && (
                        <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 p-4 text-sm text-slate-200 leading-relaxed space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">Sample Answer</p>
                          <p>{item.sampleAnswer}</p>
                        </div>
                      )}

                      {/* Answer Input and Evaluation Action */}
                      <div className="space-y-2.5 pt-1">
                        <textarea
                          rows={3}
                          value={answersMap[key] ?? ''}
                          onChange={(e) =>
                            setAnswersMap((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          placeholder="Type your practice answer here to get an instant AI score and feedback..."
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0E1117] p-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all leading-relaxed"
                        />
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            disabled={evaluatingKey === key}
                            onClick={() => handleEvaluateAnswer(key, item.question)}
                          >
                            {evaluatingKey === key ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Evaluating...
                              </>
                            ) : (
                              <>
                                <Send className="h-3.5 w-3.5" />
                                Evaluate My Answer
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* Evaluation Feedback */}
                      {evaluation && (
                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white flex items-center gap-2">
                              Feedback &amp; Rating
                            </span>
                            <Badge variant="emerald">Score: {evaluation.score} / 10</Badge>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-1">Strengths:</p>
                            <ul className="list-disc pl-5 text-slate-300 text-xs space-y-1">
                              {evaluation.strengths.map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-1">Areas for Improvement:</p>
                            <ul className="list-disc pl-5 text-slate-300 text-xs space-y-1">
                              {evaluation.improvements.map((imp, i) => (
                                <li key={i}>{imp}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="pt-1 border-t border-white/[0.08]">
                            <p className="text-xs font-semibold uppercase tracking-wider text-blue-400 mb-1">Model Example:</p>
                            <p className="text-xs text-slate-300 italic">{evaluation.betterAnswer}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
