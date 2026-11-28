import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const resumeAnalysisSchema = z.object({
  extractedSkills: z
    .array(z.string().trim().min(1))
    .describe('Distinct technical, tool, and domain skills explicitly present in the resume'),
  strengths: z
    .array(z.string().trim().min(1))
    .describe('3 to 6 concrete strengths observed in the resume'),
  missingInfo: z
    .array(z.string().trim().min(1))
    .describe('Important missing details such as quantifiable impact metrics, GitHub/portfolio links, or summary'),
  suggestions: z
    .array(z.string().trim().min(1))
    .describe('Actionable, specific improvements tailored to the candidate and target role'),
});

export type ResumeAnalysisResult = z.infer<typeof resumeAnalysisSchema>;

/** Runs structured OpenAI resume analysis via Vercel AI SDK and returns validated fields. */
export async function analyzeResumeWithAI(params: {
  resumeText: string;
  preferredRoles: string[];
  targetRole?: string;
}): Promise<ResumeAnalysisResult> {
  const model = getAiModel();
  const roleContext = params.targetRole
    ? `Target role requested by candidate: ${params.targetRole}.`
    : params.preferredRoles.length > 0
      ? `Candidate preferred roles: ${params.preferredRoles.join(', ')}.`
      : 'No specific target role specified; provide general career guidance tailored to the candidate’s domain and background.';

  const { object } = await generateObject({
    model,
    schema: resumeAnalysisSchema,
    prompt: [
      'You are an experienced career coach reviewing a candidate resume across any industry (tech, business, finance, marketing, sales, HR, design, operations, healthcare, education, etc.).',
      'Analyze ONLY the resume text provided below. Do not invent experience or skills that are not present.',
      roleContext,
      '',
      'Resume text:',
      params.resumeText.slice(0, 14000),
    ].join('\n'),
  });

  // Deduplicate extractedSkills case-insensitively
  const seen = new Set<string>();
  const uniqueSkills: string[] = [];
  for (const skill of object.extractedSkills) {
    const key = skill.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueSkills.push(skill);
    }
  }

  return {
    ...object,
    extractedSkills: uniqueSkills.slice(0, 40),
  };
}

