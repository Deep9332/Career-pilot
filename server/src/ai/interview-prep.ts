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

/** Generates HR, technical, and role-specific interview questions with sample answers. */
export async function generateInterviewPrepWithAI(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
}): Promise<InterviewPrepResult> {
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
}

/** Evaluates a candidate practice answer and returns a 1-10 score plus concrete feedback. */
export async function evaluateInterviewAnswerWithAI(params: {
  question: string;
  userAnswer: string;
  roleTitle: string;
  company?: string;
}): Promise<AnswerEvaluationResult> {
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
}
