import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Eye,
  EyeOff,
  Loader2,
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

const statusBadgeVariant: Record<InterviewStatus, 'teal' | 'emerald' | 'rose'> = {
  SCHEDULED: 'teal',
  COMPLETED: 'emerald',
  CANCELLED: 'rose',
};

export function InterviewPrepPage() {
  const queryClient = useQueryClient();

  // Schedule interview form
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [roundName, setRoundName] = useState('Technical Round 1');
  const [scheduledAt, setScheduledAt] = useState('');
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
      const res = await api.post<{ interview: InterviewItem }>('/api/interviews', {
        company,
        roleTitle,
        roundName,
        scheduledAt: new Date(scheduledAt).toISOString(),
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
      setScheduleError(getErrorMessage(err, 'Could not schedule interview.'));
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
    if (!scheduledAt) {
      setScheduleError('Please choose a date and time.');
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

  const currentQuestions: PrepQuestionItem[] = !prepData
    ? []
    : activeTab === 'hr'
      ? prepData.hrQuestions
      : activeTab === 'technical'
        ? prepData.technicalQuestions
        : prepData.roleQuestions;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Interview Preparation</h1>
        <p className="text-sm text-slate-600">
          Schedule interviews, generate HR &amp; technical questions, and get instant feedback on
          your practice answers.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-[#0F766E]" />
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
                  placeholder="e.g., Razorpay"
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="iv-round">Round</Label>
                  <Input
                    id="iv-round"
                    value={roundName}
                    onChange={(e) => setRoundName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="iv-date">Date &amp; time</Label>
                  <Input
                    id="iv-date"
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                <Plus className="h-4 w-4" />
                {createMutation.isPending ? 'Saving...' : 'Add Interview'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">
              Scheduled &amp; Past Interviews ({interviews.length})
            </CardTitle>
            <CardDescription>
              Click &quot;Prepare&quot; on any round to load its context into the practice area.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
                <span>Loading interviews...</span>
              </div>
            ) : interviews.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No interviews scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {interviews.map((iv) => (
                  <div
                    key={iv.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900">
                          {iv.roleTitle} — {iv.company}
                        </span>
                        <Badge variant={statusBadgeVariant[iv.status]}>{iv.status}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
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
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="SCHEDULED">Scheduled</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>

                      <Button
                        variant="outline"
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
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-[#BFE3DC]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquareCode className="h-4 w-4 text-[#0F766E]" />
            Practice Question Generator &amp; Answer Evaluator
          </CardTitle>
          <CardDescription>
            Generate role-tailored HR, technical, and scenario questions, then test your own
            answers for instant scoring.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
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
              <Label>Role title</Label>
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
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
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

              <div className="space-y-4">
                {currentQuestions.map((item, idx) => {
                  const key = `${activeTab}-${idx}`;
                  const isRevealed = Boolean(revealedMap[key]);
                  const evaluation = evalMap[key];

                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="font-medium text-sm text-slate-900">
                          {idx + 1}. {item.question}
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setRevealedMap((prev) => ({ ...prev, [key]: !isRevealed }))
                          }
                        >
                          {isRevealed ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Hide Sample
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Reveal Sample
                            </>
                          )}
                        </Button>
                      </div>

                      <p className="text-xs text-[#0F766E]">Tip: {item.focusTip}</p>

                      {isRevealed && (
                        <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
                          {item.sampleAnswer}
                        </div>
                      )}

                      <div className="space-y-2 pt-1">
                        <textarea
                          rows={2}
                          value={answersMap[key] ?? ''}
                          onChange={(e) =>
                            setAnswersMap((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          placeholder="Write your practice answer here to get a score and feedback..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            variant="outline"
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

                      {evaluation && (
                        <div className="rounded-lg border border-[#BFE3DC] bg-[#E6F4F1]/50 p-3.5 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">Answer Feedback</span>
                            <Badge variant="teal">Score: {evaluation.score} / 10</Badge>
                          </div>
                          <div>
                            <p className="font-medium text-emerald-800">Strengths:</p>
                            <ul className="list-disc pl-4 text-slate-700">
                              {evaluation.strengths.map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="font-medium text-amber-800">Improvements:</p>
                            <ul className="list-disc pl-4 text-slate-700">
                              {evaluation.improvements.map((imp, i) => (
                                <li key={i}>{imp}</li>
                              ))}
                            </ul>
                          </div>
                          <p className="text-slate-800">
                            <span className="font-medium">Stronger example:</span>{' '}
                            {evaluation.betterAnswer}
                          </p>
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
