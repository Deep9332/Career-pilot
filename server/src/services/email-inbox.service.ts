import { EmailImportance, InboundEmailStatus, NotificationType, Role } from '@prisma/client';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { z } from 'zod';
import {
  classifyIncomingEmailWithAI,
  draftAdminEmailReplyWithAI,
} from '../ai/email-classifier.js';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { sendDirectEmail } from '../emails/mailer.js';
import { AppError } from '../middleware/error.js';

export const receiveInboundEmailSchema = z.object({
  senderName: z.string().trim().max(120).optional(),
  senderEmail: z.string().trim().email('Valid sender email is required'),
  recipientEmail: z.string().trim().email().optional(),
  subject: z.string().trim().min(1, 'Subject is required').max(200),
  body: z.string().trim().min(1, 'Email body is required').max(15000),
});

export const adminReplyEmailSchema = z.object({
  replySubject: z.string().trim().min(1, 'Reply subject is required').max(200),
  replyBody: z.string().trim().min(1, 'Reply body is required').max(15000),
});

export const updateEmailRuleSchema = z.object({
  autoReplyEnabled: z.boolean().optional(),
  importanceKeywords: z
    .array(z.string().trim().min(1).max(60))
    .min(1)
    .max(40)
    .optional(),
});

const DEFAULT_KEYWORDS = [
  'interview',
  'offer',
  'urgent',
  'shortlisted',
  'salary',
  'complaint',
  'billing',
  'security',
  'hr',
];

export async function getEmailAutoReplyRule() {
  return prisma.emailAutoReplyRule.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      autoReplyEnabled: true,
      importanceKeywords: DEFAULT_KEYWORDS,
    },
  });
}

export async function updateEmailAutoReplyRule(
  input: z.infer<typeof updateEmailRuleSchema>
) {
  await getEmailAutoReplyRule();
  return prisma.emailAutoReplyRule.update({
    where: { id: 'default' },
    data: {
      ...(input.autoReplyEnabled !== undefined
        ? { autoReplyEnabled: input.autoReplyEnabled }
        : {}),
      ...(input.importanceKeywords !== undefined
        ? {
            importanceKeywords: Array.from(
              new Set(input.importanceKeywords.map((k) => k.toLowerCase()))
            ),
          }
        : {}),
    },
  });
}

/**
 * Processes an incoming email:
 * 1. Matches against importance keywords + AI classification.
 * 2. If IMPORTANT -> skips auto-reply, flags NEEDS_ADMIN_REPLY, and notifies Admins.
 * 3. If NORMAL & auto-reply enabled -> sends automatic reply via SendGrid and logs AUTO_REPLIED.
 */
export async function receiveInboundEmail(
  input: z.infer<typeof receiveInboundEmailSchema>,
  associatedUserId?: string,
  externalMessageId?: string
) {
  if (externalMessageId) {
    const existing = await prisma.inboundEmail.findUnique({
      where: { externalMessageId },
    });
    if (existing) return existing;
  }

  const rule = await getEmailAutoReplyRule();
  const recipientEmail =
    input.recipientEmail || env.SENDGRID_FROM_EMAIL || 'support@careerpilot.local';

  // Link to user by explicit userId or recipient email match
  let targetUserId = associatedUserId ?? null;
  if (!targetUserId) {
    const matchedUser = await prisma.user.findUnique({
      where: { email: recipientEmail },
      select: { id: true },
    });
    targetUserId = matchedUser?.id ?? null;
  }

  const classification = await classifyIncomingEmailWithAI({
    senderName: input.senderName,
    senderEmail: input.senderEmail,
    subject: input.subject,
    body: input.body,
    importanceKeywords: rule.importanceKeywords,
  });

  const isImportant = classification.importance === 'IMPORTANT';

  if (!isImportant && rule.autoReplyEnabled) {
    let sentOk = true;
    try {
      await sendDirectEmail({
        to: input.senderEmail,
        subject: classification.autoReplySubject,
        text: classification.autoReplyBody,
      });
    } catch (err) {
      sentOk = false;
      console.error('Auto-reply SendGrid error:', err);
    }

    const record = await prisma.inboundEmail.create({
      data: {
        externalMessageId: externalMessageId || null,
        userId: targetUserId,
        senderName: input.senderName || null,
        senderEmail: input.senderEmail,
        recipientEmail,
        subject: input.subject,
        body: input.body,
        importance: EmailImportance.NORMAL,
        importanceReason: classification.reason,
        status: sentOk
          ? InboundEmailStatus.AUTO_REPLIED
          : InboundEmailStatus.NEEDS_ADMIN_REPLY,
        replySubject: sentOk ? classification.autoReplySubject : null,
        replyBody: sentOk ? classification.autoReplyBody : null,
        repliedBy: sentOk ? 'AUTO_AI' : null,
        repliedAt: sentOk ? new Date() : null,
      },
    });

    return record;
  }

  const record = await prisma.inboundEmail.create({
    data: {
      externalMessageId: externalMessageId || null,
      userId: targetUserId,
      senderName: input.senderName || null,
      senderEmail: input.senderEmail,
      recipientEmail,
      subject: input.subject,
      body: input.body,
      importance: isImportant ? EmailImportance.IMPORTANT : EmailImportance.NORMAL,
      importanceReason: classification.reason,
      status: InboundEmailStatus.NEEDS_ADMIN_REPLY,
    },
  });

  // Notify active Admins so they can reply manually
  const admins = await prisma.user.findMany({
    where: { role: Role.ADMIN, isActive: true },
    select: { id: true },
  });

  if (admins.length > 0) {
    await Promise.all(
      admins.map((admin) =>
        prisma.notification
          .create({
            data: {
              userId: admin.id,
              type: NotificationType.STATUS_UPDATE,
              subject: `Important email from ${input.senderName || input.senderEmail}: ${input.subject}`,
              bodyPreview: `${classification.reason}. Open Admin Email Desk to send a manual reply.`,
            },
          })
          .catch(() => null)
      )
    );
  }

  return record;
}

function buildUserInboxWhere(userId: string, userEmail: string) {
  const filters: Array<Record<string, unknown>> = [
    { userId },
    { recipientEmail: userEmail },
  ];
  if (env.GMAIL_USER) {
    filters.push({ recipientEmail: env.GMAIL_USER });
  }
  return { OR: filters };
}

export async function listUserInboxEmails(userId: string, userEmail: string) {
  return prisma.inboundEmail.findMany({
    where: buildUserInboxWhere(userId, userEmail),
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function deleteUserInboxEmail(userId: string, userEmail: string, emailId: string) {
  const existing = await prisma.inboundEmail.findFirst({
    where: {
      AND: [{ id: emailId }, buildUserInboxWhere(userId, userEmail)],
    },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Email not found');
  }

  await prisma.inboundEmail.delete({ where: { id: existing.id } });
  return { deletedId: existing.id };
}

const CAREER_RELEVANCE_TERMS = [
  'careerpilot',
  'career',
  'job',
  'resume',
  'cv',
  'interview',
  'offer',
  'hiring',
  'recruiter',
  'shortlisted',
  'salary',
  'vacancy',
  'internship',
  'application',
  'candidate',
  'position',
  'opening',
  'hr',
];

function isAutomatedSender(email: string): boolean {
  return (
    email.includes('noreply') ||
    email.includes('no-reply') ||
    email.includes('mailer-daemon') ||
    email.includes('newsletter') ||
    email.includes('marketing') ||
    email.includes('notifications@') ||
    email.includes('digest@') ||
    email === 'learn@sentry.io'
  );
}

function isRelevantToProject(
  subject: string,
  body: string,
  extraKeywords: string[]
): boolean {
  const combined = `${subject}\n${body}`.toLowerCase();
  const terms = [...CAREER_RELEVANCE_TERMS, ...extraKeywords.map((k) => k.toLowerCase())];
  return terms.some((term) => term && combined.includes(term));
}

let isSyncingGmail = false;

/**
 * Syncs recent unread emails from Gmail via IMAP (excluding self/noreply senders to prevent loops)
 * and processes them through the importance classifier & auto-reply pipeline.
 */
export async function syncGmailInbox() {
  if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD) {
    throw new AppError(
      400,
      'GMAIL_NOT_CONFIGURED',
      'GMAIL_USER and GMAIL_APP_PASSWORD must be configured in server/.env.'
    );
  }

  if (isSyncingGmail) {
    return { synced: 0, skipped: 0, message: 'Sync already in progress' };
  }

  isSyncingGmail = true;
  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: env.GMAIL_USER,
      pass: env.GMAIL_APP_PASSWORD,
    },
    logger: false,
  });

  let synced = 0;
  let skipped = 0;

  try {
    try {
      await client.connect();
    } catch (imapErr) {
      const msg = imapErr instanceof Error ? imapErr.message : 'Failed to connect to Gmail IMAP';
      console.warn('[Gmail IMAP Sync]:', msg);
      return {
        synced: 0,
        skipped: 0,
        message: `Gmail sync idle: ${msg}. Check Gmail IMAP/App Password settings.`,
      };
    }
    const lock = await client.getMailboxLock('INBOX');
    try {
      const since = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const uids = await client.search({ since }, { uid: true });
      const recentUids = Array.isArray(uids) ? uids.slice(-15) : [];

      const rule = await getEmailAutoReplyRule();

      for (const uid of recentUids) {
        const msg = await client.fetchOne(String(uid), { source: true, uid: true }, { uid: true });
        if (!msg || !msg.source) continue;

        const parsed = await simpleParser(msg.source);
        const fromAddr = parsed.from?.value?.[0];
        const senderEmail = (fromAddr?.address || '').trim().toLowerCase();
        const senderName = fromAddr?.name?.trim() || undefined;

        if (
          !senderEmail ||
          senderEmail === env.GMAIL_USER.toLowerCase() ||
          senderEmail === env.SENDGRID_FROM_EMAIL.toLowerCase() ||
          isAutomatedSender(senderEmail)
        ) {
          skipped++;
          continue;
        }

        const subject = (parsed.subject || '(No Subject)').slice(0, 200);
        const bodyText = (parsed.text || '').trim() || '(Empty email body)';

        if (!isRelevantToProject(subject, bodyText, rule.importanceKeywords)) {
          skipped++;
          continue;
        }

        const externalId = parsed.messageId || `gmail-uid-${uid}`;
        const existing = await prisma.inboundEmail.findUnique({
          where: { externalMessageId: externalId },
          select: { id: true },
        });
        if (existing) {
          skipped++;
          continue;
        }

        await receiveInboundEmail(
          {
            senderName,
            senderEmail,
            recipientEmail: env.GMAIL_USER,
            subject,
            body: bodyText.slice(0, 15000),
          },
          undefined,
          externalId
        );
        synced++;
      }
    } finally {
      lock.release();
    }

    await client.logout();
    return { synced, skipped };
  } finally {
    isSyncingGmail = false;
  }
}

export async function listAdminInboundEmails(statusFilter?: InboundEmailStatus) {
  const [emails, needsReplyCount, autoRepliedCount, adminRepliedCount, rule] =
    await Promise.all([
      prisma.inboundEmail.findMany({
        where: statusFilter ? { status: statusFilter } : undefined,
        orderBy: [{ importance: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      }),
      prisma.inboundEmail.count({
        where: { status: InboundEmailStatus.NEEDS_ADMIN_REPLY },
      }),
      prisma.inboundEmail.count({
        where: { status: InboundEmailStatus.AUTO_REPLIED },
      }),
      prisma.inboundEmail.count({
        where: { status: InboundEmailStatus.ADMIN_REPLIED },
      }),
      getEmailAutoReplyRule(),
    ]);

  return {
    emails,
    counts: {
      needsReplyCount,
      autoRepliedCount,
      adminRepliedCount,
      total: needsReplyCount + autoRepliedCount + adminRepliedCount,
    },
    rule,
  };
}

export async function adminReplyToInboundEmail(params: {
  emailId: string;
  adminName: string;
  replySubject: string;
  replyBody: string;
}) {
  const email = await prisma.inboundEmail.findUnique({
    where: { id: params.emailId },
  });
  if (!email) {
    throw new AppError(404, 'NOT_FOUND', 'Inbound email not found');
  }

  await sendDirectEmail({
    to: email.senderEmail,
    subject: params.replySubject,
    text: params.replyBody,
  });

  return prisma.inboundEmail.update({
    where: { id: params.emailId },
    data: {
      status: InboundEmailStatus.ADMIN_REPLIED,
      replySubject: params.replySubject,
      replyBody: params.replyBody,
      repliedBy: params.adminName,
      repliedAt: new Date(),
    },
  });
}

export async function generateAdminReplyDraft(emailId: string) {
  const email = await prisma.inboundEmail.findUnique({
    where: { id: emailId },
  });
  if (!email) {
    throw new AppError(404, 'NOT_FOUND', 'Inbound email not found');
  }

  return draftAdminEmailReplyWithAI({
    senderName: email.senderName || undefined,
    senderEmail: email.senderEmail,
    subject: email.subject,
    body: email.body,
  });
}

export async function deleteAdminInboundEmail(emailId: string) {
  const existing = await prisma.inboundEmail.findUnique({
    where: { id: emailId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Inbound email not found');
  }

  await prisma.inboundEmail.delete({ where: { id: existing.id } });
  return { deletedId: existing.id };
}

