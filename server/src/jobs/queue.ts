import { DeliveryStatus, NotificationType } from '@prisma/client';
import { PgBoss } from 'pg-boss';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

export const QUEUES = {
  SYNC_JOBS_CRON: 'sync-jobs-cron',
  MATCH_NEW_JOBS: 'match-new-jobs',
  CHECK_REMINDERS_CRON: 'check-reminders-cron',
  SEND_EMAIL: 'send-email',
} as const;

export interface SendEmailJobPayload {
  notificationId: string;
  to: string;
  type: NotificationType;
  subject: string;
  text: string;
  html: string;
}

let bossInstance: PgBoss | null = null;

/** Returns the singleton PgBoss instance backed by PostgreSQL. */
export function getQueueBoss(): PgBoss {
  if (!bossInstance) {
    bossInstance = new PgBoss(env.DATABASE_URL);
    bossInstance.on('error', (err) => {
      console.error('pg-boss error:', err);
    });
  }
  return bossInstance;
}

/** Creates a QUEUED Notification record and enqueues delivery onto pg-boss send-email queue. */
export async function enqueueEmailNotification(params: {
  userId: string;
  to: string;
  type: NotificationType;
  subject: string;
  text: string;
  html: string;
  jobId?: string;
  applicationId?: string;
  interviewId?: string;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      subject: params.subject,
      bodyPreview: params.text.slice(0, 500),
      jobId: params.jobId,
      applicationId: params.applicationId,
      interviewId: params.interviewId,
      deliveryStatus: DeliveryStatus.QUEUED,
    },
  });

  const boss = getQueueBoss();
  await boss.send(
    QUEUES.SEND_EMAIL,
    {
      notificationId: notification.id,
      to: params.to,
      type: params.type,
      subject: params.subject,
      text: params.text,
      html: params.html,
    } satisfies SendEmailJobPayload,
    {
      retryLimit: 3,
      retryBackoff: true,
    }
  );

  return notification;
}
