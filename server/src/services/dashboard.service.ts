import { ApplicationStatus, InterviewStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { getCandidateMatchingContext, scoreJobAgainstCandidate } from './job.service.js';

/** Aggregates user career KPIs, profile readiness, skill-matched jobs, activity series, and reminders. */
export async function getUserDashboardData(userId: string) {
  const [profile, matchingContext, accounts, activeJobs] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: {
        minMatchScore: true,
        headline: true,
        location: true,
        skills: true,
        preferredRoles: true,
      },
    }),
    getCandidateMatchingContext(userId),
    prisma.account.findMany({
      where: { userId },
      select: { providerId: true },
    }),
    prisma.job.findMany({
      where: { isActive: true },
      take: 100,
      orderBy: [{ postedAt: 'desc' }, { fetchedAt: 'desc' }],
      select: {
        id: true,
        title: true,
        company: true,
        location: true,
        workMode: true,
        description: true,
        requiredSkills: true,
        salaryText: true,
      },
    }),
  ]);
  const minScore = profile?.minMatchScore ?? 60;

  const hasSkillsOrRoles =
    matchingContext.candidateSkills.length > 0 || matchingContext.preferredRoles.length > 0;

  const recommendedJobs = hasSkillsOrRoles
    ? activeJobs
        .map((job) => {
          const scored = scoreJobAgainstCandidate(job, matchingContext);
          return {
            id: job.id,
            title: job.title,
            company: job.company,
            location: job.location,
            workMode: job.workMode,
            salaryText: job.salaryText,
            matchScore: scored.skillMatchScore,
            matchedSkills: scored.matchedSkills.slice(0, 4),
          };
        })
        .filter((j) => j.matchScore > 0)
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 4)
    : [];

  const [
    totalJobs,
    aiMatchingJobs,
    savedJobsCount,
    applications,
    interviews,
    recentAlerts,
  ] = await Promise.all([
    prisma.job.count({ where: { isActive: true } }),
    prisma.jobMatch.count({ where: { userId, matchScore: { gte: minScore } } }),
    prisma.savedJob.count({ where: { userId, job: { isActive: true } } }),
    prisma.application.findMany({
      where: { userId },
      select: { status: true, appliedDate: true },
    }),
    prisma.interview.findMany({
      where: { userId },
      orderBy: { scheduledAt: 'asc' },
      select: {
        id: true,
        company: true,
        roleTitle: true,
        roundName: true,
        scheduledAt: true,
        status: true,
      },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  const skillMatchedCount = hasSkillsOrRoles
    ? activeJobs.filter((j) => scoreJobAgainstCandidate(j, matchingContext).skillMatchScore >= minScore).length
    : 0;
  const matchingJobs = Math.max(aiMatchingJobs, skillMatchedCount);

  const readinessChecks = [
    Boolean(profile?.headline?.trim() || profile?.location?.trim()),
    matchingContext.candidateSkills.length > 0,
    Boolean(matchingContext.activeResumeName),
    matchingContext.preferredRoles.length > 0,
    applications.length > 0,
  ];
  const readinessScore = Math.round(
    (readinessChecks.filter(Boolean).length / readinessChecks.length) * 100
  );

  const totalApplications = applications.length;
  const selectedCount = applications.filter((a) => a.status === ApplicationStatus.SELECTED).length;
  const rejectedCount = applications.filter((a) => a.status === ApplicationStatus.REJECTED).length;
  const interviewsScheduled = interviews.filter((i) => i.status === InterviewStatus.SCHEDULED).length;

  // Build 6-month activity buckets
  const now = new Date();
  const buckets: { key: string; month: string; applications: number; interviews: number }[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
    buckets.push({ key, month: label, applications: 0, interviews: 0 });
  }

  const bucketMap = new Map(buckets.map((b) => [b.key, b]));
  for (const app of applications) {
    const k = `${app.appliedDate.getFullYear()}-${String(app.appliedDate.getMonth() + 1).padStart(2, '0')}`;
    const b = bucketMap.get(k);
    if (b) b.applications++;
  }
  for (const iv of interviews) {
    const k = `${iv.scheduledAt.getFullYear()}-${String(iv.scheduledAt.getMonth() + 1).padStart(2, '0')}`;
    const b = bucketMap.get(k);
    if (b) b.interviews++;
  }

  return {
    kpis: {
      totalJobs,
      matchingJobs,
      savedJobsCount,
      totalApplications,
      interviewsScheduled,
      selectedCount,
      rejectedCount,
    },
    monthlyActivity: buckets.map(({ month, applications: apps, interviews: ivs }) => ({
      month,
      applications: apps,
      interviews: ivs,
    })),
    recentAlerts,
    upcomingInterviews: interviews
      .filter((i) => i.status === InterviewStatus.SCHEDULED && i.scheduledAt >= now)
      .slice(0, 4),
    recommendedJobs,
    profileReadiness: {
      score: readinessScore,
      hasResume: Boolean(matchingContext.activeResumeName),
      activeResumeName: matchingContext.activeResumeName,
      skillsCount: matchingContext.candidateSkills.length,
      googleConnected: accounts.some((a) => a.providerId === 'google'),
      hasApplications: applications.length > 0,
    },
  };
}
