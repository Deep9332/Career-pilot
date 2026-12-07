import { ApplicationStatus, DeliveryStatus, NotificationType, Role } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { sendStatusUpdateEmail } from '../emails/mailer.js';
import { AppError } from '../middleware/error.js';
import { scoreJobAgainstCandidate } from './job.service.js';

export const onboardRecruiterSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name is required').max(140),
  companyLocation: z.string().trim().min(2, 'Company city/location is required').max(120),
  companyWebsite: z.string().trim().url('Enter a valid URL').or(z.literal('')).optional(),
  industry: z.string().trim().max(100).optional(),
  companySize: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).optional(),
});

export const createRecruiterJobSchema = z.object({
  title: z.string().trim().min(2, 'Job title is required').max(160),
  company: z.string().trim().min(2).max(140).optional(),
  location: z.string().trim().min(2, 'Job location is required').max(120),
  workMode: z.enum(['On-site', 'Hybrid', 'Remote']).default('On-site'),
  salaryText: z.string().trim().max(100).optional(),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  description: z.string().trim().min(20, 'Please add a meaningful job description').max(8000),
});

export const updateRecruiterApplicantSchema = z.object({
  status: z.nativeEnum(ApplicationStatus),
  notes: z.string().trim().max(2000).optional(),
});

/** Upgrades a regular user to RECRUITER and creates/updates their RecruiterProfile. */
export async function onboardRecruiterAccount(
  userId: string,
  input: z.infer<typeof onboardRecruiterSchema>
) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (user.role === Role.USER) {
    await prisma.user.update({
      where: { id: userId },
      data: { role: Role.RECRUITER },
    });
  }

  const profile = await prisma.recruiterProfile.upsert({
    where: { userId },
    update: {
      companyName: input.companyName,
      companyLocation: input.companyLocation,
      companyWebsite: input.companyWebsite || null,
      industry: input.industry || null,
      companySize: input.companySize || null,
      description: input.description || null,
    },
    create: {
      userId,
      companyName: input.companyName,
      companyLocation: input.companyLocation,
      companyWebsite: input.companyWebsite || null,
      industry: input.industry || null,
      companySize: input.companySize || null,
      description: input.description || null,
      isVerified: true,
    },
  });

  return { recruiterProfile: profile };
}

/** Returns Recruiter company profile, posted jobs, applicant ATS pipeline, and summary metrics. */
export async function getRecruiterDashboard(userId: string) {
  const [user, recruiterProfile, postedJobs] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    }),
    prisma.recruiterProfile.findUnique({ where: { userId } }),
    prisma.job.findMany({
      where: { postedById: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { applications: true } },
      },
    }),
  ]);

  const jobIds = postedJobs.map((j) => j.id);
  const rawApplications =
    jobIds.length > 0
      ? await prisma.application.findMany({
          where: { jobId: { in: jobIds } },
          orderBy: { appliedDate: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                profile: {
                  select: {
                    headline: true,
                    location: true,
                    experienceYears: true,
                    skills: true,
                    education: true,
                  },
                },
                resumes: {
                  where: { isActive: true },
                  orderBy: { createdAt: 'desc' },
                  take: 1,
                  select: {
                    id: true,
                    fileName: true,
                    extractedSkills: true,
                    extractedText: true,
                  },
                },
              },
            },
            resume: {
              select: {
                id: true,
                fileName: true,
                extractedSkills: true,
                extractedText: true,
              },
            },
            job: {
              select: {
                id: true,
                title: true,
                location: true,
                description: true,
                requiredSkills: true,
              },
            },
          },
        })
      : [];

  const applications = rawApplications.map((app) => {
    const activeResume = app.resume || app.user.resumes[0] || null;
    const candidateSkills = Array.from(
      new Set([...(app.user.profile?.skills ?? []), ...(activeResume?.extractedSkills ?? [])])
    );

    const score = app.job
      ? scoreJobAgainstCandidate(
          {
            title: app.job.title,
            location: app.job.location,
            description: app.job.description,
            requiredSkills: app.job.requiredSkills,
          },
          {
            candidateSkills,
            preferredRoles: [],
            preferredLocations: app.user.profile?.location ? [app.user.profile.location] : [],
          }
        )
      : null;

    return {
      id: app.id,
      jobId: app.jobId,
      company: app.company,
      roleTitle: app.roleTitle,
      status: app.status,
      appliedVia: app.appliedVia,
      appliedDate: app.appliedDate,
      coverLetterDraft: app.coverLetterDraft,
      notes: app.notes,
      matchScore: score?.skillMatchScore ?? null,
      matchedSkills: score?.matchedSkills ?? [],
      candidate: {
        id: app.user.id,
        name: app.user.name,
        email: app.user.email,
        headline: app.user.profile?.headline || null,
        location: app.user.profile?.location || null,
        experienceYears: app.user.profile?.experienceYears ?? 0,
        skills: candidateSkills,
        education: app.user.profile?.education ?? null,
      },
      resume: activeResume
        ? {
            id: activeResume.id,
            fileName: activeResume.fileName,
            extractedSkills: activeResume.extractedSkills,
            extractedText: activeResume.extractedText.slice(0, 6000),
          }
        : null,
    };
  });

  const activeJobs = postedJobs.filter((j) => j.isActive).length;
  const shortlistedCount = applications.filter((a) => a.status === ApplicationStatus.SHORTLISTED).length;
  const interviewCount = applications.filter((a) => a.status === ApplicationStatus.INTERVIEW).length;
  const selectedCount = applications.filter((a) => a.status === ApplicationStatus.SELECTED).length;

  return {
    recruiterProfile: recruiterProfile ?? {
      companyName: `${user.name}'s Company`,
      companyLocation: 'India',
      companyWebsite: null,
      industry: null,
      companySize: null,
      description: null,
      isVerified: true,
    },
    overview: {
      totalJobs: postedJobs.length,
      activeJobs,
      totalApplications: applications.length,
      shortlistedCount,
      interviewCount,
      selectedCount,
    },
    jobs: postedJobs,
    applications,
  };
}

/** Publishes a verified direct-apply employer job directly into Find Jobs. */
export async function createRecruiterJob(
  userId: string,
  input: z.infer<typeof createRecruiterJobSchema>
) {
  const profile = await prisma.recruiterProfile.findUnique({ where: { userId } });
  const companyName = input.company?.trim() || profile?.companyName;
  if (!companyName) {
    throw new AppError(400, 'COMPANY_REQUIRED', 'Please set up your company profile first');
  }

  const clientUrl = env.CLIENT_URL.replace(/\/$/, '');
  const externalId = `rec-${userId.slice(-6)}-${Date.now()}`;

  const created = await prisma.job.create({
    data: {
      externalId,
      source: 'company-direct',
      title: input.title,
      company: companyName,
      location: input.location,
      workMode: input.workMode,
      description: input.description,
      requiredSkills: input.requiredSkills,
      salaryText: input.salaryText || null,
      applyUrl: `${clientUrl}/jobs`,
      postedById: userId,
      isActive: true,
      postedAt: new Date(),
      fetchedAt: new Date(),
    },
  });

  return prisma.job.update({
    where: { id: created.id },
    data: { applyUrl: `${clientUrl}/jobs/${created.id}` },
    include: { _count: { select: { applications: true } } },
  });
}

/** Toggles visibility of a recruiter-owned job listing. */
export async function toggleRecruiterJobActive(
  userId: string,
  role: Role,
  jobId: string,
  isActive: boolean
) {
  const existing = await prisma.job.findUnique({ where: { id: jobId } });
  if (!existing) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
  }
  if (existing.postedById !== userId && role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'You can only manage jobs posted by your company');
  }

  return prisma.job.update({
    where: { id: jobId },
    data: { isActive },
    include: { _count: { select: { applications: true } } },
  });
}

/** Deletes a recruiter-owned job listing. */
export async function deleteRecruiterJob(userId: string, role: Role, jobId: string) {
  const existing = await prisma.job.findUnique({ where: { id: jobId } });
  if (!existing) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
  }
  if (existing.postedById !== userId && role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete jobs posted by your company');
  }

  await prisma.job.delete({ where: { id: jobId } });
  return { deletedId: jobId };
}

/** Updates a candidate's application status from the Recruiter ATS and notifies the candidate. */
export async function updateRecruiterApplicantStatus(
  userId: string,
  role: Role,
  applicationId: string,
  input: z.infer<typeof updateRecruiterApplicantSchema>
) {
  const app = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      job: { select: { postedById: true } },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          profile: { select: { statusEmailEnabled: true } },
        },
      },
    },
  });

  if (!app) {
    throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found');
  }

  if (app.job?.postedById !== userId && role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'You can only review applicants for your own jobs');
  }

  const updated = await prisma.application.update({
    where: { id: applicationId },
    data: {
      status: input.status,
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
  });

  if (app.status !== input.status) {
    await prisma.notification.create({
      data: {
        userId: app.user.id,
        type: NotificationType.STATUS_UPDATE,
        subject: `Recruiter Update: ${app.roleTitle} at ${app.company} → ${input.status}`,
        bodyPreview: `Your application status for ${app.roleTitle} at ${app.company} was updated to ${input.status}.${input.notes ? ` Note: ${input.notes}` : ''}`,
        jobId: app.jobId,
        applicationId: app.id,
        deliveryStatus: DeliveryStatus.SENT,
        sentAt: new Date(),
      },
    });

    if (app.user.profile?.statusEmailEnabled ?? true) {
      void sendStatusUpdateEmail({
        userId: app.user.id,
        name: app.user.name,
        email: app.user.email,
        company: app.company,
        roleTitle: app.roleTitle,
        newStatus: input.status,
        applicationId: app.id,
      }).catch((err) => console.error('Recruiter status email failed:', err));
    }
  }

  return { application: updated };
}
