import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const emailPolishSchema = z.object({
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
  tips: z.array(z.string().trim().min(1)).max(4),
});

export type EmailPolishResult = z.infer<typeof emailPolishSchema>;

function buildEmailPolishFallback(params: {
  kind: 'cover_letter' | 'follow_up';
  company: string;
  roleTitle: string;
  userName: string;
  skills: string[];
  tone?: 'professional' | 'concise' | 'enthusiastic';
  existingDraft?: string;
}): EmailPolishResult {
  const skillsText = params.skills.slice(0, 5).join(', ') || 'relevant technical and analytical skills';
  const greeting =
    params.tone === 'enthusiastic'
      ? `I am excited to reach out regarding the ${params.roleTitle} opportunity at ${params.company}!`
      : `I hope you are doing well. I am writing regarding the ${params.roleTitle} position at ${params.company}.`;

  if (params.kind === 'follow_up') {
    return {
      subject: `Follow-up: Application for ${params.roleTitle} — ${params.userName}`,
      body: [
        'Dear Hiring Team,',
        '',
        greeting,
        `I recently submitted my application and wanted to reiterate my strong interest in contributing to ${params.company} with my background in ${skillsText}.`,
        params.existingDraft?.trim() ? `\nAdditional context:\n${params.existingDraft.trim()}` : '',
        'Please let me know if you need any further information or portfolio links. Thank you for your time and consideration.',
        '',
        'Best regards,',
        params.userName,
      ]
        .filter(Boolean)
        .join('\n'),
      tips: [
        'Send follow-ups 5–7 business days after applying.',
        'Keep the subject line clear with role title and your name.',
      ],
    };
  }

  return {
    subject: `Application for ${params.roleTitle} at ${params.company} — ${params.userName}`,
    body: [
      'Dear Hiring Manager,',
      '',
      greeting,
      `With hands-on experience in ${skillsText}, I enjoy solving real-world problems and shipping reliable, user-focused work. What excites me most about ${params.company} is the opportunity to make an immediate impact alongside a high-performing team.`,
      params.existingDraft?.trim() ? `\n${params.existingDraft.trim()}` : '',
      `I would welcome the opportunity to discuss how my skills align with the ${params.roleTitle} role. Thank you for reviewing my application.`,
      '',
      'Sincerely,',
      params.userName,
    ]
      .filter(Boolean)
      .join('\n'),
    tips: [
      'Attach your latest PDF resume and include your GitHub/LinkedIn links.',
      'Replace one sentence with a specific project achievement before sending.',
    ],
  };
}

/** Generates or polishes a tailored cover letter or follow-up email with deterministic fallback. */
export async function generateOrPolishEmailWithAI(params: {
  kind: 'cover_letter' | 'follow_up';
  company: string;
  roleTitle: string;
  userName: string;
  skills: string[];
  tone?: 'professional' | 'concise' | 'enthusiastic';
  existingDraft?: string;
}): Promise<EmailPolishResult> {
  try {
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
  } catch (err) {
    console.warn('AI email polish unavailable; using deterministic template generator:', err);
    return buildEmailPolishFallback(params);
  }
}
