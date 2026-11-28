import { InterviewStatus } from '@prisma/client';
import { z } from 'zod';
import {
  evaluateInterviewAnswerWithAI,
  generateInterviewPrepWithAI,
} from '../ai/interview-prep.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/error.js';

export const createInterviewSchema = z.object({
  applicationId: z.string().min(1).optional(),
  company: z.string().trim().min(1, 'Company is required').max(140),
  roleTitle: z.string().trim().min(1, 'Role title is required').max(160),
  roundName: z.string().trim().min(1, 'Round name is required').max(120),
  scheduledAt: z.string().min(1, 'Scheduled date/time is required'),
  notes: z.string().trim().max(3000).nullable().optional(),
  status: z.nativeEnum(InterviewStatus).optional(),
});

export const updateInterviewSchema = createInterviewSchema.partial();

export const generatePrepSchema = z.object({
  interviewId: z.string().min(1).optional(),
  company: z.string().trim().min(1).max(140).optional(),
  roleTitle: z.string().trim().min(1).max(160).optional(),
  roundName: z.string().trim().max(120).optional(),
});

export const evaluateAnswerSchema = z.object({
  question: z.string().trim().min(3, 'Question is required').max(1000),
  userAnswer: z.string().trim().min(5, 'Please write your answer first').max(5000),
  roleTitle: z.string().trim().min(1).max(160),
  company: z.string().trim().max(140).optional(),
});

function parseDate(raw: string): Date {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, 'INVALID_DATE', 'Invalid interview date/time');
  }
  return date;
}

/** Lists all interviews owned by the authenticated user ordered by scheduledAt. */
export async function listInterviewsForUser(userId: string) {
  return prisma.interview.findMany({
    where: { userId },
    orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'desc' }],
  });
}

/** Creates an interview record for the authenticated user. */
export async function createInterviewForUser(
  userId: string,
  input: z.infer<typeof createInterviewSchema>
) {
  if (input.applicationId) {
    const app = await prisma.application.findFirst({
      where: { id: input.applicationId, userId },
      select: { id: true },
    });
    if (!app) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Referenced application not found');
    }
  }

  return prisma.interview.create({
    data: {
      userId,
      applicationId: input.applicationId ?? null,
      company: input.company,
      roleTitle: input.roleTitle,
      roundName: input.roundName,
      scheduledAt: parseDate(input.scheduledAt),
      notes: input.notes || null,
      status: input.status ?? InterviewStatus.SCHEDULED,
    },
  });
}

/** Updates a user-owned interview record and resets reminderSentAt if rescheduled. */
export async function updateInterviewForUser(
  userId: string,
  interviewId: string,
  input: z.infer<typeof updateInterviewSchema>
) {
  const existing = await prisma.interview.findFirst({
    where: { id: interviewId, userId },
  });
  if (!existing) {
    throw new AppError(404, 'INTERVIEW_NOT_FOUND', 'Interview not found');
  }

  const nextScheduledAt = input.scheduledAt ? parseDate(input.scheduledAt) : undefined;
  const rescheduled =
    nextScheduledAt !== undefined && nextScheduledAt.getTime() !== existing.scheduledAt.getTime();

  return prisma.interview.update({
    where: { id: existing.id },
    data: {
      company: input.company,
      roleTitle: input.roleTitle,
      roundName: input.roundName,
      status: input.status,
      ...(nextScheduledAt ? { scheduledAt: nextScheduledAt } : {}),
      ...(rescheduled ? { reminderSentAt: null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
    },
  });
}

/** Deletes a user-owned interview record. */
export async function deleteInterviewForUser(userId: string, interviewId: string) {
  const existing = await prisma.interview.findFirst({
    where: { id: interviewId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'INTERVIEW_NOT_FOUND', 'Interview not found');
  }

  await prisma.interview.delete({ where: { id: existing.id } });
  return { deletedId: existing.id };
}

/** Generates HR/Technical/Role prep questions and persists them if interviewId is provided. */
export async function generatePrepForUser(
  userId: string,
  input: z.infer<typeof generatePrepSchema>
) {
  let company = input.company;
  let roleTitle = input.roleTitle;
  let roundName = input.roundName;

  if (input.interviewId) {
    const interview = await prisma.interview.findFirst({
      where: { id: input.interviewId, userId },
    });
    if (!interview) {
      throw new AppError(404, 'INTERVIEW_NOT_FOUND', 'Interview not found');
    }
    company = company || interview.company;
    roleTitle = roleTitle || interview.roleTitle;
    roundName = roundName || interview.roundName;
  }

  if (!company || !roleTitle) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Company and roleTitle are required');
  }

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { skills: true },
  });

  const prep = await generateInterviewPrepWithAI({
    company,
    roleTitle,
    roundName,
    skills: profile?.skills ?? [],
  });

  if (input.interviewId) {
    await prisma.interview.update({
      where: { id: input.interviewId },
      data: { prepQuestions: prep },
    });
  }

  return { prep };
}

/** Evaluates a candidate practice answer with a 1-10 score and improvement feedback. */
export async function evaluatePracticeAnswer(
  input: z.infer<typeof evaluateAnswerSchema>
) {
  return evaluateInterviewAnswerWithAI(input);
}
