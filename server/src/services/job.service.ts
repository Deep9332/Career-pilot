import { JobSyncStatus, Prisma } from '@prisma/client';
import {
  computeJobMatchWithAI,
  generateSkillRoadmapWithAI,
} from '../ai/job-matcher.js';
import { prisma } from '../config/prisma.js';
import { getJobSourceAdapter } from '../jobs/adapters/index.js';
import { AppError } from '../middleware/error.js';

export interface ListJobsParams {
  search?: string;
  location?: string;
  workMode?: string;
  savedOnly?: boolean;
  matchPreferences?: boolean;
  page: number;
  limit: number;
}

/** Syncs jobs from the active legal Job API adapter, deduplicates via (source, externalId), and logs result. */
export async function syncJobsFromSource(params: {
  provider?: string;
  query?: string;
  triggeredById?: string;
}) {
  const adapter = getJobSourceAdapter(params.provider);

  try {
    const normalizedJobs = await adapter.fetchJobs(params.query);
    let newCount = 0;

    for (const item of normalizedJobs) {
      const existing = await prisma.job.findUnique({
        where: {
          source_externalId: {
            source: item.source,
            externalId: item.externalId,
          },
        },
        select: { id: true },
      });

      if (!existing) {
        newCount++;
      }

      await prisma.job.upsert({
        where: {
          source_externalId: {
            source: item.source,
            externalId: item.externalId,
          },
        },
        update: {
          title: item.title,
          company: item.company,
          location: item.location,
          workMode: item.workMode,
          description: item.description,
          requiredSkills: item.requiredSkills,
          salaryText: item.salaryText,
          applyUrl: item.applyUrl,
          postedAt: item.postedAt,
          fetchedAt: new Date(),
        },
        create: {
          externalId: item.externalId,
          source: item.source,
          title: item.title,
          company: item.company,
          location: item.location,
          workMode: item.workMode,
          description: item.description,
          requiredSkills: item.requiredSkills,
          salaryText: item.salaryText,
          applyUrl: item.applyUrl,
          postedAt: item.postedAt,
          fetchedAt: new Date(),
        },
      });
    }

    await prisma.jobSyncLog.create({
      data: {
        provider: adapter.providerName,
        status: JobSyncStatus.SUCCESS,
        fetchedCount: normalizedJobs.length,
        newCount,
        triggeredById: params.triggeredById,
      },
    });

    return {
      provider: adapter.providerName,
      fetchedCount: normalizedJobs.length,
      newCount,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'External job API sync failed';
    await prisma.jobSyncLog.create({
      data: {
        provider: adapter.providerName,
        status: JobSyncStatus.FAILED,
        fetchedCount: 0,
        newCount: 0,
        errorMessage: message,
        triggeredById: params.triggeredById,
      },
    });

    if (err instanceof AppError) throw err;
    throw new AppError(
      502,
      'JOB_SOURCE_UNAVAILABLE',
      `Job source (${adapter.providerName}) is currently unavailable: ${message}`
    );
  }
}

/** Lists active jobs with search/location/preference filters, SavedJob flags, and cached match scores. */
export async function listJobsForUser(userId: string, params: ListJobsParams) {
  const where: Prisma.JobWhereInput = {
    isActive: true,
  };

  const andConditions: Prisma.JobWhereInput[] = [];

  if (params.search?.trim()) {
    const q = params.search.trim();
    andConditions.push({
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { company: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ],
    });
  }

  if (params.location?.trim()) {
    andConditions.push({
      location: { contains: params.location.trim(), mode: 'insensitive' },
    });
  }

  if (params.workMode?.trim()) {
    andConditions.push({
      workMode: { contains: params.workMode.trim(), mode: 'insensitive' },
    });
  }

  if (params.savedOnly) {
    andConditions.push({
      savedBy: { some: { userId } },
    });
  }

  if (params.matchPreferences) {
    const profile = await prisma.profile.findUnique({
      where: { userId },
      select: { preferredRoles: true, preferredLocations: true, skills: true },
    });

    const roleTerms = profile?.preferredRoles ?? [];
    const locTerms = profile?.preferredLocations ?? [];
    const skillTerms = profile?.skills ?? [];

    const prefOr: Prisma.JobWhereInput[] = [];
    for (const role of roleTerms) {
      prefOr.push({ title: { contains: role, mode: 'insensitive' } });
    }
    for (const loc of locTerms) {
      prefOr.push({ location: { contains: loc, mode: 'insensitive' } });
    }
    if (skillTerms.length > 0) {
      prefOr.push({ requiredSkills: { hasSome: skillTerms } });
    }

    if (prefOr.length > 0) {
      andConditions.push({ OR: prefOr });
    }
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  const skip = (params.page - 1) * params.limit;

  const [total, jobs] = await Promise.all([
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      skip,
      take: params.limit,
      orderBy: [{ postedAt: 'desc' }, { fetchedAt: 'desc' }],
      include: {
        savedBy: {
          where: { userId },
          select: { id: true },
        },
        matches: {
          where: { userId },
          select: { matchScore: true },
        },
      },
    }),
  ]);

  const nowMs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  return {
    jobs: jobs.map(({ savedBy, matches, ...job }) => ({
      ...job,
      isSaved: savedBy.length > 0,
      matchScore: matches[0]?.matchScore ?? null,
      isNew: nowMs - job.fetchedAt.getTime() < oneDayMs,
    })),
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

/** Returns a single active job with saved status and cached JobMatch for the user. */
export async function getJobDetailsForUser(userId: string, jobId: string) {
  const job = await prisma.job.findFirst({
    where: { id: jobId, isActive: true },
    include: {
      savedBy: {
        where: { userId },
        select: { id: true },
      },
      matches: {
        where: { userId },
        take: 1,
      },
    },
  });

  if (!job) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
  }

  const { savedBy, matches, ...rest } = job;
  return {
    job: {
      ...rest,
      isSaved: savedBy.length > 0,
      match: matches[0] ?? null,
    },
  };
}

/** Lists all jobs bookmarked by the authenticated user. */
export async function listSavedJobsForUser(userId: string) {
  const saved = await prisma.savedJob.findMany({
    where: { userId, job: { isActive: true } },
    orderBy: { createdAt: 'desc' },
    include: {
      job: {
        include: {
          matches: {
            where: { userId },
            select: { matchScore: true },
          },
        },
      },
    },
  });

  return saved.map((entry) => ({
    ...entry.job,
    isSaved: true,
    matchScore: entry.job.matches[0]?.matchScore ?? null,
    savedAt: entry.createdAt,
  }));
}

/** Bookmarks a job for the authenticated user (idempotent). */
export async function saveJobForUser(userId: string, jobId: string) {
  const job = await prisma.job.findFirst({
    where: { id: jobId, isActive: true },
    select: { id: true },
  });
  if (!job) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
  }

  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId, jobId } },
    update: {},
    create: { userId, jobId },
  });

  return { saved: true, jobId };
}

/** Removes a job bookmark for the authenticated user. */
export async function unsaveJobForUser(userId: string, jobId: string) {
  await prisma.savedJob.deleteMany({
    where: { userId, jobId },
  });

  return { saved: false, jobId };
}

/** Returns cached JobMatch or computes a fresh compatibility breakdown via OpenAI. */
export async function getOrComputeJobMatch(
  userId: string,
  jobId: string,
  forceRefresh = false
) {
  const job = await prisma.job.findFirst({
    where: { id: jobId, isActive: true },
  });
  if (!job) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
  }

  if (!forceRefresh) {
    const existing = await prisma.jobMatch.findUnique({
      where: { userId_jobId: { userId, jobId } },
    });
    if (existing) {
      return { match: existing, cached: true };
    }
  }

  const [profile, activeResume] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: { skills: true },
    }),
    prisma.resume.findFirst({
      where: { userId },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, extractedText: true, extractedSkills: true },
    }),
  ]);

  const combinedSkills = Array.from(
    new Set([...(profile?.skills ?? []), ...(activeResume?.extractedSkills ?? [])])
  );

  if (combinedSkills.length === 0 && !activeResume?.extractedText) {
    throw new AppError(
      400,
      'PROFILE_OR_RESUME_REQUIRED',
      'Please add skills in My Profile or upload a PDF resume before running job matching'
    );
  }

  const result = await computeJobMatchWithAI({
    jobTitle: job.title,
    company: job.company,
    description: job.description,
    requiredSkills: job.requiredSkills,
    profileSkills: combinedSkills,
    resumeText: activeResume?.extractedText,
  });

  const match = await prisma.jobMatch.upsert({
    where: { userId_jobId: { userId, jobId } },
    update: {
      resumeId: activeResume?.id ?? null,
      matchScore: result.matchScore,
      matchingSkills: result.matchingSkills,
      missingSkills: result.missingSkills,
      suggestions: result.suggestions,
    },
    create: {
      userId,
      jobId,
      resumeId: activeResume?.id ?? null,
      matchScore: result.matchScore,
      matchingSkills: result.matchingSkills,
      missingSkills: result.missingSkills,
      suggestions: result.suggestions,
    },
  });

  return { match, cached: false };
}

/** Generates and stores a 7-day learning roadmap for missing skills on a job match. */
export async function generateJobSkillRoadmap(userId: string, jobId: string) {
  const { match } = await getOrComputeJobMatch(userId, jobId, false);
  const [job, profile] = await Promise.all([
    prisma.job.findUniqueOrThrow({ where: { id: jobId }, select: { title: true } }),
    prisma.profile.findUnique({ where: { userId }, select: { skills: true } }),
  ]);

  const roadmap = await generateSkillRoadmapWithAI({
    jobTitle: job.title,
    missingSkills: match.missingSkills,
    currentSkills: profile?.skills ?? [],
  });

  const updated = await prisma.jobMatch.update({
    where: { id: match.id },
    data: { learningRoadmap: roadmap },
  });

  return { match: updated };
}
