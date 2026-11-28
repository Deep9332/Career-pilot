import { ApplicationStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { generateOrPolishEmailWithAI } from '../ai/email-polish.js';
import { prisma } from '../config/prisma.js';
import { sendStatusUpdateEmail } from '../emails/mailer.js';
import { AppError } from '../middleware/error.js';

export const createApplicationSchema = z.object({
  jobId: z.string().min(1).optional(),
  company: z.string().trim().min(1, 'Company is required').max(140),
  roleTitle: z.string().trim().min(1, 'Role title is required').max(160),
  status: z.nativeEnum(ApplicationStatus).optional(),
  appliedDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  followUpDate: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .nullable()
    .optional(),
  salary: z.string().trim().max(100).nullable().optional(),
  applyUrl: z.string().trim().url('Enter a valid URL').or(z.literal('')).nullable().optional(),
  notes: z.string().trim().max(3000).nullable().optional(),
});

export const updateApplicationSchema = createApplicationSchema.partial().extend({
  coverLetterDraft: z.string().max(8000).nullable().optional(),
  followUpDraft: z.string().max(4000).nullable().optional(),
});

export const emailPolishInputSchema = z.object({
  applicationId: z.string().min(1).optional(),
  kind: z.enum(['cover_letter', 'follow_up']),
  company: z.string().trim().min(1).max(140),
  roleTitle: z.string().trim().min(1).max(160),
  tone: z.enum(['professional', 'concise', 'enthusiastic']).optional(),
  existingDraft: z.string().max(5000).optional(),
});

function parseOptionalDate(val: string | null | undefined): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(400, 'INVALID_DATE', 'Invalid date format');
  }
  return parsed;
}

/** Lists applications belonging strictly to the authenticated user. */
export async function listApplicationsForUser(
  userId: string,
  filters: { status?: ApplicationStatus; search?: string }
) {
  const where: Prisma.ApplicationWhereInput = { userId };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { company: { contains: q, mode: 'insensitive' } },
      { roleTitle: { contains: q, mode: 'insensitive' } },
      { notes: { contains: q, mode: 'insensitive' } },
    ];
  }

  return prisma.application.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
  });
}

/** Creates a new application record owned by the authenticated user. */
export async function createApplicationForUser(
  userId: string,
  input: z.infer<typeof createApplicationSchema>
) {
  if (input.jobId) {
    const job = await prisma.job.findUnique({
      where: { id: input.jobId },
      select: { id: true },
    });
    if (!job) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Referenced job was not found');
    }
  }

  return prisma.application.create({
    data: {
      userId,
      jobId: input.jobId ?? null,
      company: input.company,
      roleTitle: input.roleTitle,
      status: input.status ?? ApplicationStatus.APPLIED,
      appliedDate: parseOptionalDate(input.appliedDate) ?? new Date(),
      followUpDate: parseOptionalDate(input.followUpDate) ?? null,
      salary: input.salary || null,
      applyUrl: input.applyUrl || null,
      notes: input.notes || null,
    },
  });
}

/** Updates an application owned by userId and sends a status email if status changed. */
export async function updateApplicationForUser(
  userId: string,
  applicationId: string,
  input: z.infer<typeof updateApplicationSchema>
) {
  const existing = await prisma.application.findFirst({
    where: { id: applicationId, userId },
  });
  if (!existing) {
    throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
  }

  const followUpDate = parseOptionalDate(input.followUpDate);
  const appliedDate = parseOptionalDate(input.appliedDate);
  const followUpChanged =
    followUpDate !== undefined &&
    followUpDate?.getTime() !== existing.followUpDate?.getTime();

  const updated = await prisma.application.update({
    where: { id: existing.id },
    data: {
      company: input.company,
      roleTitle: input.roleTitle,
      status: input.status,
      ...(appliedDate !== undefined && appliedDate !== null ? { appliedDate } : {}),
      ...(followUpDate !== undefined
        ? { followUpDate, ...(followUpChanged ? { followUpRemindedAt: null } : {}) }
        : {}),
      ...(input.salary !== undefined ? { salary: input.salary || null } : {}),
      ...(input.applyUrl !== undefined ? { applyUrl: input.applyUrl || null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      ...(input.coverLetterDraft !== undefined ? { coverLetterDraft: input.coverLetterDraft } : {}),
      ...(input.followUpDraft !== undefined ? { followUpDraft: input.followUpDraft } : {}),
    },
  });

  if (input.status && input.status !== existing.status) {
    const [user, profile] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
      prisma.profile.findUnique({ where: { userId }, select: { statusEmailEnabled: true } }),
    ]);

    if (user && (profile?.statusEmailEnabled ?? true)) {
      void sendStatusUpdateEmail({
        userId,
        name: user.name,
        email: user.email,
        applicationId: updated.id,
        company: updated.company,
        roleTitle: updated.roleTitle,
        newStatus: updated.status,
      }).catch((err) => console.error('Status update email failed:', err));
    }
  }

  return updated;
}

/** Deletes a user-owned application record. */
export async function deleteApplicationForUser(userId: string, applicationId: string) {
  const existing = await prisma.application.findFirst({
    where: { id: applicationId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
  }

  await prisma.application.delete({ where: { id: existing.id } });
  return { deletedId: existing.id };
}

/** Generates/polishes a cover letter or follow-up email and saves it if linked to an application. */
export async function polishEmailForUser(
  userId: string,
  input: z.infer<typeof emailPolishInputSchema>
) {
  const [user, profile] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } }),
    prisma.profile.findUnique({ where: { userId }, select: { skills: true } }),
  ]);

  const result = await generateOrPolishEmailWithAI({
    kind: input.kind,
    company: input.company,
    roleTitle: input.roleTitle,
    userName: user.name,
    skills: profile?.skills ?? [],
    tone: input.tone,
    existingDraft: input.existingDraft,
  });

  if (input.applicationId) {
    const app = await prisma.application.findFirst({
      where: { id: input.applicationId, userId },
      select: { id: true },
    });
    if (app) {
      await prisma.application.update({
        where: { id: app.id },
        data:
          input.kind === 'cover_letter'
            ? { coverLetterDraft: result.body }
            : { followUpDraft: `Subject: ${result.subject}\n\n${result.body}` },
      });
    }
  }

  return result;
}
