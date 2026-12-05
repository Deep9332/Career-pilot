import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

const questionItemSchema = z.object({
  question: z.string().trim().min(1),
  sampleAnswer: z.string().trim().min(1),
  focusTip: z.string().trim().min(1),
});

export const interviewPrepSchema = z.object({
  hrQuestions: z.array(questionItemSchema).min(2).max(5),
  technicalQuestions: z.array(questionItemSchema).min(3).max(6),
  roleQuestions: z.array(questionItemSchema).min(2).max(5),
});

export type InterviewPrepResult = z.infer<typeof interviewPrepSchema>;

export const answerEvaluationSchema = z.object({
  score: z.number().int().min(1).max(10),
  strengths: z.array(z.string().trim().min(1)).min(1).max(4),
  improvements: z.array(z.string().trim().min(1)).min(1).max(4),
  betterAnswer: z.string().trim().min(1),
});

export type AnswerEvaluationResult = z.infer<typeof answerEvaluationSchema>;

function buildInterviewPrepFallback(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
}): InterviewPrepResult {
  const topSkill = params.skills[0] || 'your core domain skill';
  const secondSkill = params.skills[1] || 'problem-solving';

  return {
    hrQuestions: [
      {
        question: `Tell me about yourself and why you are interested in the ${params.roleTitle} role at ${params.company}.`,
        sampleAnswer: `I have hands-on experience working with ${params.skills.slice(0, 3).join(', ') || 'modern tools and workflows'}. I admire ${params.company}’s focus on quality and scale, and I’m excited to bring my execution mindset to this ${params.roleTitle} team.`,
        focusTip: 'Keep your pitch under 90 seconds: Past experience -> Key wins -> Why this company.',
      },
      {
        question: 'Describe a challenging deadline or conflict in a team project and how you handled it.',
        sampleAnswer: 'In a tight sprint deadline, I broke down blockers into smaller milestones, aligned expectations early with teammates, and delivered the critical module on time with zero regressions.',
        focusTip: 'Use the STAR method (Situation, Task, Action, Result) with a clear outcome.',
      },
    ],
    technicalQuestions: [
      {
        question: `How have you used ${topSkill} in a real project, and what best practices do you follow?`,
        sampleAnswer: `I used ${topSkill} to build modular, maintainable features. I focus on clean separation of concerns, edge-case validation, and performance profiling to keep solutions reliable.`,
        focusTip: `Mention concrete architecture choices and trade-offs around ${topSkill}.`,
      },
      {
        question: `Explain a tricky bug or bottleneck you solved involving ${secondSkill}.`,
        sampleAnswer: `I reproduced the issue systematically using logs and metrics, isolated the root cause, applied a clean fix with regression checks, and documented the prevention steps.`,
        focusTip: 'Walk through your debugging process step-by-step.',
      },
      {
        question: `How do you ensure quality, security, and scalability when delivering ${params.roleTitle} tasks?`,
        sampleAnswer: 'I validate inputs early, automate core test flows, review edge cases before shipping, and monitor logs after release.',
        focusTip: 'Connect quality practices directly to user impact.',
      },
    ],
    roleQuestions: [
      {
        question: `What would your first 30–60 days look like if you join ${params.company} as ${params.roleTitle}?`,
        sampleAnswer: `In the first 30 days, I would learn ${params.company}’s codebase/processes and ship small fixes; by day 60, I’d take full ownership of core deliverables and collaborate proactively across teams.`,
        focusTip: 'Show curiosity, fast ramp-up, and ownership.',
      },
      {
        question: `How do you prioritize multiple urgent tasks during a busy ${params.roundName || 'work'} cycle?`,
        sampleAnswer: 'I evaluate business impact vs urgency, clarify expectations with stakeholders, tackle high-leverage tasks first, and communicate progress transparently.',
        focusTip: 'Emphasize clarity and stakeholder communication.',
      },
    ],
  };
}

function evaluateAnswerFallback(params: {
  question: string;
  userAnswer: string;
  roleTitle: string;
  company?: string;
}): AnswerEvaluationResult {
  const words = params.userAnswer.trim().split(/\s+/).filter(Boolean);
  const hasNumbers = /\d+/.test(params.userAnswer);
  const hasActionVerbs = /(built|led|designed|improved|implemented|solved|managed|created|optimized|delivered)/i.test(
    params.userAnswer
  );

  let score = 5;
  if (words.length >= 25) score += 1;
  if (words.length >= 50) score += 1;
  if (hasActionVerbs) score += 1;
  if (hasNumbers) score += 1;
  if (words.length < 12) score = Math.max(3, score - 2);

  const strengths: string[] = [];
  if (words.length >= 25) strengths.push('Good level of detail and structured explanation.');
  if (hasActionVerbs) strengths.push('Uses strong ownership and action-oriented phrasing.');
  if (hasNumbers) strengths.push('Includes helpful numbers or concrete specifics.');
  if (strengths.length === 0) strengths.push('Directly addresses the prompt with a clear starting point.');

  const improvements: string[] = [];
  if (words.length < 35) improvements.push('Expand your answer to 3–5 sentences using the STAR (Situation, Task, Action, Result) format.');
  if (!hasNumbers) improvements.push('Add a measurable metric or concrete outcome (e.g., time saved, % improvement, scale handled).');
  if (!hasActionVerbs) improvements.push('Highlight your personal contribution using strong action verbs (Built, Implemented, Optimized).');

  return {
    score: Math.min(10, Math.max(1, score)),
    strengths,
    improvements: improvements.length > 0 ? improvements : ['Keep practicing delivery speed and clarity for confident interviews.'],
    betterAnswer: `For the ${params.roleTitle} role${params.company ? ` at ${params.company}` : ''}, a strong response follows STAR: briefly set the context, explain the exact technical/operational action you took, and conclude with a measurable result (such as faster execution, higher accuracy, or happier users).`,
  };
}

/** Generates HR, technical, and role-specific interview questions with smart fallback. */
export async function generateInterviewPrepWithAI(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
}): Promise<InterviewPrepResult> {
  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: interviewPrepSchema,
      prompt: [
        'Generate realistic interview preparation questions, concise model sample answers, and a short focusTip for each.',
        `Company: ${params.company}`,
        `Role Title: ${params.roleTitle}`,
        `Interview Round: ${params.roundName || 'General / Domain + HR'}`,
        `Candidate Skills: ${params.skills.join(', ') || 'General professional and domain skills'}`,
      ].join('\n'),
    });

    return object;
  } catch (err) {
    console.warn('AI interview prep unavailable; using deterministic question generator:', err);
    return buildInterviewPrepFallback(params);
  }
}

/** Evaluates a candidate practice answer and returns a 1-10 score plus concrete feedback. */
export async function evaluateInterviewAnswerWithAI(params: {
  question: string;
  userAnswer: string;
  roleTitle: string;
  company?: string;
}): Promise<AnswerEvaluationResult> {
  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: answerEvaluationSchema,
      prompt: [
        'Evaluate the candidate interview answer objectively on a 1 to 10 scale.',
        'Highlight concrete strengths, specific improvements, and provide a concise stronger example answer.',
        `Role Title: ${params.roleTitle}`,
        params.company ? `Company: ${params.company}` : '',
        `Question: ${params.question}`,
        `Candidate Answer: ${params.userAnswer}`,
      ]
        .filter(Boolean)
        .join('\n'),
    });

    return object;
  } catch (err) {
    console.warn('AI answer evaluation unavailable; using deterministic evaluator:', err);
    return evaluateAnswerFallback(params);
  }
}
