import crypto from 'node:crypto';
import { DeliveryStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/error.js';

export const adminUpdateUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.nativeEnum(Role).optional(),
});

export const adminCreateJobSchema = z.object({
  title: z.string().trim().min(2).max(160),
  company: z.string().trim().min(1).max(140),
  location: z.string().trim().min(1).max(120),
  workMode: z.string().trim().max(60).optional(),
  description: z.string().trim().min(10).max(10000),
  requiredSkills: z.array(z.string().trim().min(1)).max(25).default([]),
  salaryText: z.string().trim().max(100).optional(),
  applyUrl: z.string().trim().url('Enter a valid apply URL'),
});

export async function getAdminOverview() {
  const [
    totalUsers,
    activeUsers,
    totalJobs,
    activeJobs,
    totalApplications,
    totalResumes,
    sentEmails,
    failedEmails,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.job.count(),
    prisma.job.count({ where: { isActive: true } }),
    prisma.application.count(),
    prisma.resume.count(),
    prisma.notification.count({ where: { deliveryStatus: DeliveryStatus.SENT } }),
    prisma.notification.count({ where: { deliveryStatus: DeliveryStatus.FAILED } }),
  ]);

  return {
    totalUsers,
    activeUsers,
    totalJobs,
    activeJobs,
    totalApplications,
    totalResumes,
    sentEmails,
    failedEmails,
  };
}

export async function listAdminUsers() {
  return prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      _count: {
        select: {
          applications: true,
          resumes: true,
          notifications: true,
        },
      },
    },
  });
}

export async function updateAdminUser(
  actingAdminId: string,
  targetUserId: string,
  input: z.infer<typeof adminUpdateUserSchema>
) {
  if (actingAdminId === targetUserId && (input.isActive === false || input.role === Role.USER)) {
    throw new AppError(
      400,
      'CANNOT_MODIFY_SELF',
      'You cannot deactivate or demote your own admin account'
    );
  }

  return prisma.user.update({
    where: { id: targetUserId },
    data: {
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
}

export async function listAdminJobs() {
  return prisma.job.findMany({
    orderBy: [{ createdByAdmin: 'desc' }, { fetchedAt: 'desc' }],
    take: 100,
  });
}

export async function createAdminJob(input: z.infer<typeof adminCreateJobSchema>) {
  return prisma.job.create({
    data: {
      externalId: `admin-${crypto.randomUUID()}`,
      source: 'admin',
      title: input.title,
      company: input.company,
      location: input.location,
      workMode: input.workMode || null,
      description: input.description,
      requiredSkills: input.requiredSkills,
      salaryText: input.salaryText || null,
      applyUrl: input.applyUrl,
      isActive: true,
      createdByAdmin: true,
      postedAt: new Date(),
      fetchedAt: new Date(),
    },
  });
}

export async function toggleAdminJobActive(jobId: string, isActive: boolean) {
  return prisma.job.update({
    where: { id: jobId },
    data: { isActive },
  });
}

export async function deleteAdminJob(jobId: string) {
  await prisma.job.delete({ where: { id: jobId } });
  return { deletedId: jobId };
}

export async function getAdminLogs() {
  const [syncLogs, emailLogs] = await Promise.all([
    prisma.jobSyncLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        triggeredBy: { select: { email: true } },
      },
    }),
    prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        user: { select: { email: true } },
      },
    }),
  ]);

  return { syncLogs, emailLogs };
}
