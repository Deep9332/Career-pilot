import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const jobMatchSchema = z.object({
  matchScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe('Estimated compatibility percentage from 0 to 100 based on skills and experience'),
  matchingSkills: z
    .array(z.string().trim().min(1))
    .describe('Skills present in the candidate profile or resume that align with the job'),
  missingSkills: z
    .array(z.string().trim().min(1))
    .describe('Important skills or tools required by the job that are missing or unclear in candidate data'),
  suggestions: z
    .array(z.string().trim().min(1))
    .describe('3 to 5 concrete suggestions to improve fit for this specific role'),
});

export type JobMatchResult = z.infer<typeof jobMatchSchema>;

export const learningRoadmapSchema = z.object({
  summary: z.string().trim().min(1),
  days: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        focusTopic: z.string().trim().min(1),
        tasks: z.array(z.string().trim().min(1)).min(1).max(4),
      })
    )
    .length(7),
});

export type LearningRoadmapResult = z.infer<typeof learningRoadmapSchema>;

/** Evaluates resume/profile skills against a job description using structured OpenAI output. */
export async function computeJobMatchWithAI(params: {
  jobTitle: string;
  company: string;
  description: string;
  requiredSkills: string[];
  profileSkills: string[];
  resumeText?: string;
}): Promise<JobMatchResult> {
  const model = getAiModel();

  const { object } = await generateObject({
    model,
    schema: jobMatchSchema,
    prompt: [
      'Compare the candidate skills and resume text against the job description below.',
      'Be realistic and conservative. Only count matchingSkills that genuinely appear in candidate skills or resume text.',
      '',
      `Job Title: ${params.jobTitle}`,
      `Company: ${params.company}`,
      `Listed Job Tags: ${params.requiredSkills.join(', ') || 'None'}`,
      `Job Description: ${params.description.slice(0, 8000)}`,
      '',
      `Candidate Profile Skills: ${params.profileSkills.join(', ') || 'None listed'}`,
      `Candidate Resume Excerpt: ${(params.resumeText || 'No resume uploaded').slice(0, 6000)}`,
    ].join('\n'),
  });

  return object;
}

/** Generates a practical 7-day learning checklist targeting a job's missing skills. */
export async function generateSkillRoadmapWithAI(params: {
  jobTitle: string;
  missingSkills: string[];
  currentSkills: string[];
}): Promise<LearningRoadmapResult> {
  const model = getAiModel();

  const { object } = await generateObject({
    model,
    schema: learningRoadmapSchema,
    prompt: [
      'Create a focused 7-day learning checklist to help a candidate bridge their missing skills for a target job.',
      'Each day should have a clear focusTopic and 2-3 concrete, practical tasks.',
      '',
      `Target Role: ${params.jobTitle}`,
      `Candidate Current Skills: ${params.currentSkills.join(', ') || 'General professional fundamentals'}`,
      `Missing Skills to Learn: ${params.missingSkills.join(', ') || 'Role-specific core competencies and practical execution'}`,
    ].join('\n'),
  });

  return object;
}
