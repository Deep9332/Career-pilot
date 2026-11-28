import { ApplicationStatus, InterviewStatus, NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import {
  buildFollowUpReminderTemplate,
  buildInterviewReminderTemplate,
  buildNewJobAlertTemplate,
  deliverNotificationEmail,
} from '../emails/mailer.js';
import { getOrComputeJobMatch, syncJobsFromSource } from '../services/job.service.js';
import {
  enqueueEmailNotification,
  getQueueBoss,
  QUEUES,
  type SendEmailJobPayload,
} from './queue.js';

/** Matches newly fetched jobs against opted-in users and enqueues idempotent NEW_JOB_ALERT emails. */
export async function runMatchNewJobs(jobSinceHours = 12): Promise<number> {
  const since = new Date(Date.now() - jobSinceHours * 60 * 60 * 1000);
  const recentJobs = await prisma.job.findMany({
    where: { isActive: true, fetchedAt: { gte: since } },
    orderBy: { fetchedAt: 'desc' },
    take: 20,
  });

  if (recentJobs.length === 0) return 0;

  const profiles = await prisma.profile.findMany({
    where: {
      emailAlertsEnabled: true,
      user: { isActive: true },
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  let alertsQueued = 0;

  for (const profile of profiles) {
    const roleTerms = profile.preferredRoles.map((r) => r.toLowerCase());
    const skillTerms = profile.skills.map((s) => s.toLowerCase());

    const candidates = recentJobs.filter((job) => {
      const hay = `${job.title} ${job.requiredSkills.join(' ')}`.toLowerCase();
      const roleHit = roleTerms.length === 0 || roleTerms.some((r) => hay.includes(r));
      const skillHit = skillTerms.length === 0 || skillTerms.some((s) => hay.includes(s));
      return roleHit || skillHit;
    });

    for (const job of candidates.slice(0, 5)) {
      try {
        const { match } = await getOrComputeJobMatch(profile.userId, job.id, false);
        if (match.matchScore < profile.minMatchScore || match.notifiedAt !== null) {
          continue;
        }

        // Atomic duplicate prevention: only one worker can claim notifiedAt
        const claim = await prisma.jobMatch.updateMany({
          where: { id: match.id, notifiedAt: null },
          data: { notifiedAt: new Date() },
        });
        if (claim.count === 0) continue;

        const tpl = buildNewJobAlertTemplate({
          name: profile.user.name,
          jobId: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          matchScore: match.matchScore,
        });

        await enqueueEmailNotification({
          userId: profile.user.id,
          to: profile.user.email,
          type: NotificationType.NEW_JOB_ALERT,
          ...tpl,
          jobId: job.id,
        });
        alertsQueued++;
      } catch (err) {
        console.warn(`match-new-jobs skipped job ${job.id} for user ${profile.userId}:`, err);
      }
    }
  }

  return alertsQueued;
}

/** Checks upcoming interviews and due application follow-ups and enqueues reminder emails. */
export async function runReminderCheckNow(): Promise<{
  interviewReminders: number;
  followUpReminders: number;
}> {
  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  let interviewReminders = 0;
  let followUpReminders = 0;

  const dueInterviews = await prisma.interview.findMany({
    where: {
      status: InterviewStatus.SCHEDULED,
      reminderSentAt: null,
      scheduledAt: { gte: now, lte: next24h },
      user: { isActive: true },
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  for (const iv of dueInterviews) {
    const claim = await prisma.interview.updateMany({
      where: { id: iv.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() },
    });
    if (claim.count === 0) continue;

    const tpl = buildInterviewReminderTemplate({
      name: iv.user.name,
      company: iv.company,
      roleTitle: iv.roleTitle,
      roundName: iv.roundName,
      scheduledAt: iv.scheduledAt,
    });

    await enqueueEmailNotification({
      userId: iv.user.id,
      to: iv.user.email,
      type: NotificationType.INTERVIEW_REMINDER,
      ...tpl,
      interviewId: iv.id,
    });
    interviewReminders++;
  }

  const dueFollowUps = await prisma.application.findMany({
    where: {
      followUpRemindedAt: null,
      followUpDate: { lte: endOfToday },
      status: { notIn: [ApplicationStatus.SELECTED, ApplicationStatus.REJECTED] },
      user: { isActive: true },
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  for (const app of dueFollowUps) {
    const claim = await prisma.application.updateMany({
      where: { id: app.id, followUpRemindedAt: null },
      data: { followUpRemindedAt: new Date() },
    });
    if (claim.count === 0) continue;

    const tpl = buildFollowUpReminderTemplate({
      name: app.user.name,
      company: app.company,
      roleTitle: app.roleTitle,
    });

    await enqueueEmailNotification({
      userId: app.user.id,
      to: app.user.email,
      type: NotificationType.FOLLOW_UP_REMINDER,
      ...tpl,
      applicationId: app.id,
    });
    followUpReminders++;
  }

  return { interviewReminders, followUpReminders };
}

/** Starts pg-boss, creates queues, schedules cron jobs, and registers all workers. */
export async function startWorkers() {
  const boss = getQueueBoss();
  await boss.start();

  await Promise.all(Object.values(QUEUES).map((name) => boss.createQueue(name)));

  await boss.schedule(QUEUES.SYNC_JOBS_CRON, '0 */6 * * *', {});
  await boss.schedule(QUEUES.CHECK_REMINDERS_CRON, '0 * * * *', {});

  await boss.work(QUEUES.SYNC_JOBS_CRON, async () => {
    const result = await syncJobsFromSource({});
    if (result.newCount > 0) {
      await boss.send(QUEUES.MATCH_NEW_JOBS, {});
    }
  });

  await boss.work(QUEUES.MATCH_NEW_JOBS, async () => {
    await runMatchNewJobs();
  });

  await boss.work(QUEUES.CHECK_REMINDERS_CRON, async () => {
    await runReminderCheckNow();
  });

  await boss.work<SendEmailJobPayload>(QUEUES.SEND_EMAIL, async (jobs) => {
    for (const job of jobs) {
      await deliverNotificationEmail(job.data);
    }
  });

  console.log('pg-boss workers and cron schedules active.');
}

/** Gracefully stops pg-boss background workers. */
export async function stopWorkers() {
  const boss = getQueueBoss();
  await boss.stop();
}
