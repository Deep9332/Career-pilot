import { ApplicationStatus, InterviewStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';

/** Aggregates user career KPIs, 6-month activity series, recent alerts, and upcoming interviews. */
export async function getUserDashboardData(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { minMatchScore: true },
  });
  const minScore = profile?.minMatchScore ?? 60;

  const [
    totalJobs,
    matchingJobs,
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
  };
}
