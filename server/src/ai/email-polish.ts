import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const emailPolishSchema = z.object({
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
  tips: z.array(z.string().trim().min(1)).max(4),
});

export type EmailPolishResult = z.infer<typeof emailPolishSchema>;

/** Generates or polishes a tailored cover letter or follow-up email via OpenAI. */
export async function generateOrPolishEmailWithAI(params: {
  kind: 'cover_letter' | 'follow_up';
  company: string;
  roleTitle: string;
  userName: string;
  skills: string[];
  tone?: 'professional' | 'concise' | 'enthusiastic';
  existingDraft?: string;
}): Promise<EmailPolishResult> {
  const model = getAiModel();
  const tone = params.tone || 'professional';

  const taskInstruction =
    params.kind === 'cover_letter'
      ? 'Write or polish a concise, tailored cover letter (180-250 words) for this job application.'
      : 'Write or polish a polite, clear follow-up email (100-160 words) checking on this job application.';

  const { object } = await generateObject({
    model,
    schema: emailPolishSchema,
    prompt: [
      taskInstruction,
      `Tone: ${tone}.`,
      `Candidate Name: ${params.userName}`,
      `Candidate Skills: ${params.skills.join(', ') || 'Relevant domain and professional skills'}`,
      `Company: ${params.company}`,
      `Role Title: ${params.roleTitle}`,
      params.existingDraft?.trim()
        ? `Existing draft to polish and improve:\n${params.existingDraft.trim()}`
        : 'No existing draft provided; create a strong starting draft without fabricating fake metrics.',
    ].join('\n'),
  });

  return object;
}
