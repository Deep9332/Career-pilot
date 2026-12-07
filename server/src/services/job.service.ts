import { ApplicationStatus, DeliveryStatus, JobSyncStatus, NotificationType, Prisma } from '@prisma/client';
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
  directOnly?: boolean;
  matchPreferences?: boolean;
  recommendedOnly?: boolean;
  sort?: 'newest' | 'best_match';
  page: number;
  limit: number;
}

function escapeSkillRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesToken(haystack: string, skill: string): boolean {
  const clean = skill.trim();
  if (!clean) return false;
  if (clean.length <= 3 || clean.includes('+') || clean.includes('#') || clean.includes('.')) {
    return new RegExp(`(^|[^a-z0-9])${escapeSkillRegex(clean)}($|[^a-z0-9])`, 'i').test(haystack);
  }
  return haystack.toLowerCase().includes(clean.toLowerCase());
}

/** Merges profile and active-resume skills deduplicated case-insensitively. */
export async function getCandidateMatchingContext(userId: string) {
  const [profile, activeResume] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: { skills: true, preferredRoles: true, preferredLocations: true },
    }),
    prisma.resume.findFirst({
      where: { userId },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, fileName: true, extractedSkills: true },
    }),
  ]);

  const seen = new Set<string>();
  const candidateSkills: string[] = [];
  for (const s of [...(profile?.skills ?? []), ...(activeResume?.extractedSkills ?? [])]) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      candidateSkills.push(trimmed);
    }
  }

  return {
    candidateSkills,
    preferredRoles: profile?.preferredRoles ?? [],
    preferredLocations: profile?.preferredLocations ?? [],
    activeResumeName: activeResume?.fileName ?? null,
  };
}

/** Computes instant deterministic skill overlap & compatibility score for a job card. */
export function scoreJobAgainstCandidate(
  job: {
    title: string;
    location: string;
    description: string;
    requiredSkills: string[];
  },
  context: {
    candidateSkills: string[];
    preferredRoles: string[];
    preferredLocations: string[];
  }
) {
  const { candidateSkills, preferredRoles, preferredLocations } = context;
  const tagsLower = job.requiredSkills.map((s) => s.toLowerCase());
  const titleLower = job.title.toLowerCase();
  const titleAndTags = `${job.title} ${job.requiredSkills.join(' ')}`;
  const fullHaystack = `${titleAndTags} ${job.description}`;

  const matchedSkills: string[] = [];
  let titleOrTagHits = 0;

  for (const skill of candidateSkills) {
    if (matchesToken(fullHaystack, skill)) {
      matchedSkills.push(skill);
      if (
        tagsLower.some((t) => t === skill.toLowerCase()) ||
        matchesToken(titleAndTags, skill)
      ) {
        titleOrTagHits++;
      }
    }
  }

  const roleMatched = preferredRoles.some((role) => {
    const words = role
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    return (
      titleLower.includes(role.toLowerCase()) ||
      (words.length > 0 && words.every((w) => titleLower.includes(w)))
    );
  });

  const locLower = job.location.toLowerCase();
  const locationMatched = preferredLocations.some((loc) =>
    locLower.includes(loc.toLowerCase())
  );

  let skillMatchScore = 0;
  if (matchedSkills.length > 0 || roleMatched) {
    const denominator = Math.max(3, Math.min(job.requiredSkills.length || 5, 7));
    const skillRatio = Math.min(1, (matchedSkills.length + titleOrTagHits * 0.5) / denominator);
    skillMatchScore = Math.round(
      Math.min(98, 28 + skillRatio * 55 + (roleMatched ? 12 : 0) + (locationMatched ? 5 : 0))
    );
  }

  return {
    matchedSkills,
    skillMatchScore,
    roleMatched,
    locationMatched,
  };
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
    const dedupedMap = new Map<string, (typeof normalizedJobs)[number]>();
    for (const item of normalizedJobs) {
      dedupedMap.set(`${item.source}::${item.externalId}`, item);
    }
    const dedupedJobs = [...dedupedMap.values()];

    const existingRows =
      dedupedJobs.length > 0
        ? await prisma.job.findMany({
            where: {
              OR: dedupedJobs.map((item) => ({ source: item.source, externalId: item.externalId })),
            },
            select: { source: true, externalId: true },
          })
        : [];
    const existingSet = new Set(existingRows.map((r) => `${r.source}::${r.externalId}`));
    const newCount = dedupedJobs.filter(
      (item) => !existingSet.has(`${item.source}::${item.externalId}`)
    ).length;

    const batchSize = 15;
    const fetchedAt = new Date();
    for (let i = 0; i < dedupedJobs.length; i += batchSize) {
      const batch = dedupedJobs.slice(i, i + batchSize);
      await Promise.all(
        batch.map((item) =>
          prisma.job.upsert({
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
              fetchedAt,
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
              fetchedAt,
            },
          })
        )
      );
    }

    await prisma.jobSyncLog.create({
      data: {
        provider: adapter.providerName,
        status: JobSyncStatus.SUCCESS,
        fetchedCount: dedupedJobs.length,
        newCount,
        triggeredById: params.triggeredById,
      },
    });

    return {
      provider: adapter.providerName,
      fetchedCount: dedupedJobs.length,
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

/** Lists active jobs with instant resume/profile skill matching, ranking, and SavedJob flags. */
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
        { requiredSkills: { has: q } },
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

  if (params.directOnly) {
    andConditions.push({
      source: 'company-direct',
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  const context = await getCandidateMatchingContext(userId);
  const useSkillFiltering = Boolean(params.recommendedOnly || params.matchPreferences);
  const sortByMatch = params.sort === 'best_match' || useSkillFiltering;
  const hasCandidateCriteria =
    context.candidateSkills.length > 0 || context.preferredRoles.length > 0;

  const nowMs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  // When skill-based ranking/filtering is active (and user has skills/roles), score in memory for case-insensitive matching
  if (sortByMatch || hasCandidateCriteria) {
    const allMatchingWhere = await prisma.job.findMany({
      where,
      take: 500,
      orderBy: [{ postedAt: 'desc' }, { fetchedAt: 'desc' }],
      include: {
        savedBy: {
          where: { userId },
          select: { id: true },
        },
        matches: {
          where: { userId },
          select: { matchScore: true, matchingSkills: true },
        },
        applications: {
          where: { userId },
          select: { id: true, status: true },
          take: 1,
        },
      },
    });

    const scored = allMatchingWhere.map(({ savedBy, matches, applications, ...job }) => {
      const aiMatch = matches[0] ?? null;
      const computed = hasCandidateCriteria
        ? scoreJobAgainstCandidate(job, context)
        : { matchedSkills: [], skillMatchScore: 0, roleMatched: false, locationMatched: false };

      const effectiveScore =
        aiMatch?.matchScore ?? (computed.skillMatchScore > 0 ? computed.skillMatchScore : null);
      const matchedSkills =
        aiMatch && aiMatch.matchingSkills.length > 0
          ? aiMatch.matchingSkills
          : computed.matchedSkills;

      return {
        ...job,
        isSaved: savedBy.length > 0,
        hasApplied: applications.length > 0,
        applicationStatus: applications[0]?.status ?? null,
        matchScore: effectiveScore,
        matchSource: aiMatch ? ('ai' as const) : computed.skillMatchScore > 0 ? ('skills' as const) : null,
        matchedSkills,
        roleMatched: computed.roleMatched,
        isNew: nowMs - job.fetchedAt.getTime() < oneDayMs,
      };
    });

    const filtered = useSkillFiltering && hasCandidateCriteria
      ? scored.filter((j) => j.matchedSkills.length > 0 || j.roleMatched || j.matchScore !== null)
      : scored;

    if (sortByMatch) {
      filtered.sort((a, b) => {
        const scoreDiff = (b.matchScore ?? -1) - (a.matchScore ?? -1);
        if (scoreDiff !== 0) return scoreDiff;
        const skillDiff = b.matchedSkills.length - a.matchedSkills.length;
        if (skillDiff !== 0) return skillDiff;
        return b.fetchedAt.getTime() - a.fetchedAt.getTime();
      });
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / params.limit));
    const safePage = Math.min(params.page, totalPages);
    const skip = (safePage - 1) * params.limit;

    return {
      jobs: filtered.slice(skip, skip + params.limit).map(({ roleMatched: _r, ...rest }) => rest),
      pagination: {
        page: safePage,
        limit: params.limit,
        total,
        totalPages,
      },
      matchingContext: {
        candidateSkills: context.candidateSkills,
        preferredRoles: context.preferredRoles,
        activeResumeName: context.activeResumeName,
      },
    };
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
          select: { matchScore: true, matchingSkills: true },
        },
        applications: {
          where: { userId },
          select: { id: true, status: true },
          take: 1,
        },
      },
    }),
  ]);

  return {
    jobs: jobs.map(({ savedBy, matches, applications, ...job }) => ({
      ...job,
      isSaved: savedBy.length > 0,
      hasApplied: applications.length > 0,
      applicationStatus: applications[0]?.status ?? null,
      matchScore: matches[0]?.matchScore ?? null,
      matchSource: matches[0] ? ('ai' as const) : null,
      matchedSkills: matches[0]?.matchingSkills ?? [],
      isNew: nowMs - job.fetchedAt.getTime() < oneDayMs,
    })),
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
    matchingContext: {
      candidateSkills: context.candidateSkills,
      preferredRoles: context.preferredRoles,
      activeResumeName: context.activeResumeName,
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
      applications: {
        where: { userId },
        select: { id: true, status: true },
        take: 1,
      },
    },
  });

  if (!job) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
  }

  const { savedBy, matches, applications, ...rest } = job;
  return {
    job: {
      ...rest,
      isSaved: savedBy.length > 0,
      hasApplied: applications.length > 0,
      applicationStatus: applications[0]?.status ?? null,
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

/** Submits a 1-click in-app application with resume attachment & recruiter notification. */
export async function easyApplyForJob(
  userId: string,
  jobId: string,
  input: { resumeId?: string; coverLetter?: string; notes?: string }
) {
  const job = await prisma.job.findFirst({
    where: { id: jobId, isActive: true },
  });
  if (!job) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found or no longer active');
  }

  const existing = await prisma.application.findFirst({
    where: { userId, jobId },
    select: { id: true, status: true },
  });
  if (existing) {
    throw new AppError(409, 'ALREADY_APPLIED', 'You have already applied for this role.');
  }

  let selectedResumeId: string | null = null;
  if (input.resumeId) {
    const owned = await prisma.resume.findFirst({
      where: { id: input.resumeId, userId },
      select: { id: true },
    });
    if (!owned) {
      throw new AppError(404, 'RESUME_NOT_FOUND', 'Selected resume not found');
    }
    selectedResumeId = owned.id;
  } else {
    const activeResume = await prisma.resume.findFirst({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    selectedResumeId = activeResume?.id ?? null;
  }

  const candidate = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });

  const application = await prisma.application.create({
    data: {
      userId,
      jobId: job.id,
      resumeId: selectedResumeId,
      company: job.company,
      roleTitle: job.title,
      status: ApplicationStatus.APPLIED,
      appliedVia: 'EASY_APPLY',
      appliedDate: new Date(),
      salary: job.salaryText,
      applyUrl: job.applyUrl,
      coverLetterDraft: input.coverLetter?.trim() || null,
      notes:
        input.notes?.trim() ||
        (job.postedById
          ? 'Submitted directly to verified employer via CareerPilot Easy Apply.'
          : 'Submitted via CareerPilot In-App Easy Apply.'),
    },
  });

  await prisma.notification.create({
    data: {
      userId,
      type: NotificationType.STATUS_UPDATE,
      subject: `Application Submitted: ${job.title} at ${job.company}`,
      bodyPreview: job.postedById
        ? `Your profile and resume were delivered directly to ${job.company}'s Recruiter ATS.`
        : `Your application for ${job.title} at ${job.company} is tracked in My Applications.`,
      jobId: job.id,
      applicationId: application.id,
      deliveryStatus: DeliveryStatus.SENT,
      sentAt: new Date(),
    },
  });

  if (job.postedById && job.postedById !== userId) {
    await prisma.notification.create({
      data: {
        userId: job.postedById,
        type: NotificationType.STATUS_UPDATE,
        subject: `New Applicant: ${candidate?.name || 'Candidate'} applied for ${job.title}`,
        bodyPreview: `${candidate?.name || 'A candidate'} (${candidate?.email || ''}) applied via Easy Apply. Review their resume in Recruiter Portal.`,
        jobId: job.id,
        applicationId: application.id,
        deliveryStatus: DeliveryStatus.SENT,
        sentAt: new Date(),
      },
    });
  }

  return { application, deliveredToRecruiter: Boolean(job.postedById) };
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
