import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

const classifySchema = z.object({
  importance: z.enum(['NORMAL', 'IMPORTANT']),
  reason: z.string().trim().min(1),
  autoReplySubject: z.string().trim().min(1),
  autoReplyBody: z.string().trim().min(1),
});

export type EmailClassificationResult = z.infer<typeof classifySchema>;

const adminReplyDraftSchema = z.object({
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
});

/**
 * Classifies an incoming email as NORMAL or IMPORTANT based on admin keywords and AI context,
 * and generates a polite auto-reply draft for NORMAL emails.
 */
export async function classifyIncomingEmailWithAI(params: {
  senderName?: string;
  senderEmail: string;
  subject: string;
  body: string;
  importanceKeywords: string[];
}): Promise<EmailClassificationResult> {
  const combined = `${params.subject}\n${params.body}`.toLowerCase();
  const matchedKeywords = params.importanceKeywords.filter((kw) =>
    combined.includes(kw.toLowerCase())
  );

  try {
    const model = getAiModel();
    const { object } = await generateObject({
      model,
      schema: classifySchema,
      prompt: [
        'You are an email triage assistant for CareerPilot AI.',
        'Decide whether the incoming email is IMPORTANT (requires manual Admin reply) or NORMAL (safe for automatic polite reply).',
        'Mark as IMPORTANT if it mentions: interview scheduling/invites, job offers, salary negotiation, urgent deadlines, account/billing/security issues, complaints, or escalations.',
        `Configured importance keywords: ${params.importanceKeywords.join(', ') || 'none'}.`,
        matchedKeywords.length > 0
          ? `Note: The email matched these importance keywords: ${matchedKeywords.join(', ')}.`
          : 'No configured keywords matched directly.',
        'Also write a concise, helpful autoReplySubject and autoReplyBody suitable if the email is NORMAL. Always sign off as "CareerPilot AI" (never Helpdesk).',
        '',
        `From: ${params.senderName || 'Sender'} <${params.senderEmail}>`,
        `Subject: ${params.subject}`,
        `Body:\n${params.body.slice(0, 4000)}`,
      ].join('\n'),
    });

    if (matchedKeywords.length > 0 && object.importance !== 'IMPORTANT') {
      return {
        ...object,
        importance: 'IMPORTANT',
        reason: `Matched importance keyword(s): ${matchedKeywords.join(', ')}`,
      };
    }

    return object;
  } catch {
    if (matchedKeywords.length > 0) {
      return {
        importance: 'IMPORTANT',
        reason: `Matched importance keyword(s): ${matchedKeywords.join(', ')}`,
        autoReplySubject: `Re: ${params.subject}`,
        autoReplyBody: 'Thank you for your email. Our team has flagged this as high priority and will reply shortly.',
      };
    }

    return {
      importance: 'NORMAL',
      reason: 'Standard inquiry (no importance keywords matched)',
      autoReplySubject: `Re: ${params.subject}`,
      autoReplyBody: [
        `Hi ${params.senderName || 'there'},`,
        '',
        'Thank you for reaching out to CareerPilot AI. We have received your message and logged it in our system.',
        'If you need any urgent assistance, please reply with "URGENT" in the subject line and an administrator will review it directly.',
        '',
        'Best regards,',
        'CareerPilot AI Support',
      ].join('\n'),
    };
  }
}

/** Generates a tailored manual reply draft for the Admin Email Desk with template fallback. */
export async function draftAdminEmailReplyWithAI(params: {
  senderName?: string;
  senderEmail: string;
  subject: string;
  body: string;
  tone?: 'professional' | 'concise' | 'warm';
}) {
  try {
    const model = getAiModel();
    const { object } = await generateObject({
      model,
      schema: adminReplyDraftSchema,
      prompt: [
        `Draft a clear, ${params.tone || 'professional'} reply from a CareerPilot AI Administrator to the incoming email below.`,
        `Sender: ${params.senderName || 'Sender'} <${params.senderEmail}>`,
        `Subject: ${params.subject}`,
        `Email Body:\n${params.body.slice(0, 4000)}`,
      ].join('\n'),
    });
    return object;
  } catch (err) {
    console.warn('AI admin reply draft unavailable; using structured fallback:', err);
    const name = params.senderName || 'there';
    return {
      subject: params.subject.toLowerCase().startsWith('re:')
        ? params.subject
        : `Re: ${params.subject}`,
      body: [
        `Hi ${name},`,
        '',
        'Thank you for reaching out to CareerPilot AI. We have carefully reviewed your message regarding "' + params.subject + '".',
        'We will follow up with the next steps shortly. Please feel free to share any additional details or preferred timings.',
        '',
        'Best regards,',
        'CareerPilot AI Admin Team',
      ].join('\n'),
    };
  }
}

