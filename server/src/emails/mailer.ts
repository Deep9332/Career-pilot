import sgMail from '@sendgrid/mail';
import { DeliveryStatus, NotificationType } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

const hasSendGrid = Boolean(env.SENDGRID_API_KEY && env.SENDGRID_FROM_EMAIL);

if (hasSendGrid) {
  sgMail.setApiKey(env.SENDGRID_API_KEY);
}

export interface EmailTemplatePayload {
  subject: string;
  text: string;
  html: string;
}

interface SendEmailParams extends EmailTemplatePayload {
  userId: string;
  to: string;
  type: NotificationType;
  jobId?: string;
  applicationId?: string;
  interviewId?: string;
}

/** Delivers an existing QUEUED Notification record via SendGrid (or dev preview) and updates status. */
export async function deliverNotificationEmail(params: {
  notificationId: string;
  to: string;
  type: NotificationType;
  subject: string;
  text: string;
  html: string;
}) {
  if (!hasSendGrid) {
    if (env.NODE_ENV === 'production') {
      await prisma.notification.update({
        where: { id: params.notificationId },
        data: {
          deliveryStatus: DeliveryStatus.FAILED,
          errorMessage: 'SendGrid is not configured (SENDGRID_API_KEY or SENDGRID_FROM_EMAIL missing)',
        },
      });
      return;
    }

    console.log(
      `[Email Dev Preview] To: ${params.to} | Type: ${params.type} | Subject: ${params.subject}`
    );
    console.log(`[Email Dev Preview] Body: ${params.text}`);

    await prisma.notification.update({
      where: { id: params.notificationId },
      data: {
        deliveryStatus: DeliveryStatus.SENT,
        sentAt: new Date(),
      },
    });
    return;
  }

  try {
    await sgMail.send({
      to: params.to,
      from: { email: env.SENDGRID_FROM_EMAIL, name: 'CareerPilot AI' },
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    await prisma.notification.update({
      where: { id: params.notificationId },
      data: {
        deliveryStatus: DeliveryStatus.SENT,
        sentAt: new Date(),
      },
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'SendGrid delivery error';
    console.error(`SendGrid delivery failed for ${params.type}:`, errorMessage);

    await prisma.notification.update({
      where: { id: params.notificationId },
      data: {
        deliveryStatus: DeliveryStatus.FAILED,
        errorMessage,
      },
    });
    throw err;
  }
}

/** Sends a direct email via SendGrid (or logs in dev preview if unconfigured). */
export async function sendDirectEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  if (!hasSendGrid) {
    console.log(`[Email Dev Preview] Direct To: ${params.to} | Subject: ${params.subject}`);
    console.log(`[Email Dev Preview] Body: ${params.text}`);
    return { delivered: false, preview: true };
  }

  await sgMail.send({
    to: params.to,
    from: { email: env.SENDGRID_FROM_EMAIL, name: 'CareerPilot AI' },
    replyTo: { email: env.SENDGRID_FROM_EMAIL, name: 'CareerPilot AI' },
    subject: params.subject,
    text: params.text,
    html: params.html || `<p>${params.text.replace(/\n/g, '<br/>')}</p>`,
  });

  return { delivered: true, preview: false };
}

/** Creates a Notification record and delivers immediately (used for auth/immediate triggers). */
export async function sendAndLogEmail(params: SendEmailParams) {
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

  try {
    await deliverNotificationEmail({
      notificationId: notification.id,
      to: params.to,
      type: params.type,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
  } catch {
    // Error is already logged on Notification row; avoid breaking caller request flow.
  }

  return notification;
}

export async function sendWelcomeEmail(user: { id: string; name: string; email: string }) {
  const dashboardUrl = `${env.CLIENT_URL}/dashboard`;
  const subject = 'Welcome to CareerPilot';
  const text = `Hi ${user.name},\n\nWelcome to CareerPilot! Complete your profile, upload your PDF resume, and start discovering matching jobs.\n\nOpen your workspace: ${dashboardUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px;">
      <h2 style="color: #0f766e; margin-bottom: 8px;">Welcome to CareerPilot</h2>
      <p>Hi ${user.name},</p>
      <p>Your workspace is ready. Next steps:</p>
      <ul>
        <li>Add your skills and preferred roles in <strong>My Profile</strong></li>
        <li>Upload your PDF resume for a resume breakdown</li>
        <li>Track applications and practice interview questions</li>
      </ul>
      <p style="margin-top: 20px;">
        <a href="${dashboardUrl}" style="background: #0f766e; color: #ffffff; padding: 10px 16px; border-radius: 6px; text-decoration: none;">Open CareerPilot</a>
      </p>
    </div>
  `;

  return sendAndLogEmail({
    userId: user.id,
    to: user.email,
    type: NotificationType.WELCOME,
    subject,
    text,
    html,
  });
}

export async function sendPasswordResetEmail(params: {
  userId: string;
  name: string;
  email: string;
  resetUrl: string;
}) {
  const subject = 'Reset your CareerPilot password';
  const text = `Hi ${params.name},\n\nUse this link to reset your CareerPilot password:\n${params.resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px;">
      <h2 style="color: #0f766e; margin-bottom: 8px;">Reset your password</h2>
      <p>Hi ${params.name},</p>
      <p>Click the button below to set a new password for your CareerPilot account:</p>
      <p style="margin: 20px 0;">
        <a href="${params.resetUrl}" style="background: #0f766e; color: #ffffff; padding: 10px 16px; border-radius: 6px; text-decoration: none;">Reset password</a>
      </p>
      <p style="font-size: 13px; color: #475569;">If you did not request a password reset, you can ignore this email.</p>
    </div>
  `;

  return sendAndLogEmail({
    userId: params.userId,
    to: params.email,
    type: NotificationType.PASSWORD_RESET,
    subject,
    text,
    html,
  });
}

export async function sendStatusUpdateEmail(params: {
  userId: string;
  name: string;
  email: string;
  applicationId: string;
  company: string;
  roleTitle: string;
  newStatus: string;
}) {
  const trackerUrl = `${env.CLIENT_URL}/applications`;
  const subject = `Application status updated: ${params.roleTitle} at ${params.company}`;
  const text = `Hi ${params.name},\n\nYour application for ${params.roleTitle} at ${params.company} is now marked as ${params.newStatus}.\n\nView tracker: ${trackerUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px;">
      <h2 style="color: #0f766e; margin-bottom: 8px;">Application status updated</h2>
      <p>Hi ${params.name},</p>
      <p>Your application for <strong>${params.roleTitle}</strong> at <strong>${params.company}</strong> is now:</p>
      <p style="font-size: 16px; font-weight: bold; color: #0f766e;">${params.newStatus}</p>
      <p style="margin-top: 16px;">
        <a href="${trackerUrl}" style="background: #0f766e; color: #ffffff; padding: 10px 16px; border-radius: 6px; text-decoration: none;">Open My Applications</a>
      </p>
    </div>
  `;

  return sendAndLogEmail({
    userId: params.userId,
    to: params.email,
    type: NotificationType.STATUS_UPDATE,
    subject,
    text,
    html,
    applicationId: params.applicationId,
  });
}

export function buildNewJobAlertTemplate(params: {
  name: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  matchScore: number;
}): EmailTemplatePayload {
  const jobUrl = `${env.CLIENT_URL}/jobs/${params.jobId}`;
  const subject = `New job match (${params.matchScore}%): ${params.title} at ${params.company}`;
  const text = `Hi ${params.name},\n\nA new job matches your profile (${params.matchScore}% estimated match):\n${params.title} at ${params.company} (${params.location})\n\nView details: ${jobUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px;">
      <h2 style="color: #0f766e; margin-bottom: 8px;">New matching job found</h2>
      <p>Hi ${params.name},</p>
      <p><strong>${params.title}</strong> at <strong>${params.company}</strong> (${params.location}) has an estimated <strong>${params.matchScore}% match</strong> with your profile.</p>
      <p style="margin-top: 16px;">
        <a href="${jobUrl}" style="background: #0f766e; color: #ffffff; padding: 10px 16px; border-radius: 6px; text-decoration: none;">View Job Details</a>
      </p>
    </div>
  `;
  return { subject, text, html };
}

export function buildInterviewReminderTemplate(params: {
  name: string;
  company: string;
  roleTitle: string;
  roundName: string;
  scheduledAt: Date;
}): EmailTemplatePayload {
  const prepUrl = `${env.CLIENT_URL}/interview-prep`;
  const when = params.scheduledAt.toLocaleString();
  const subject = `Interview reminder: ${params.roleTitle} at ${params.company}`;
  const text = `Hi ${params.name},\n\nReminder: Your ${params.roundName} interview for ${params.roleTitle} at ${params.company} is scheduled for ${when}.\n\nPractice questions: ${prepUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px;">
      <h2 style="color: #0f766e; margin-bottom: 8px;">Upcoming interview reminder</h2>
      <p>Hi ${params.name},</p>
      <p>Your <strong>${params.roundName}</strong> for <strong>${params.roleTitle}</strong> at <strong>${params.company}</strong> is scheduled for <strong>${when}</strong>.</p>
      <p style="margin-top: 16px;">
        <a href="${prepUrl}" style="background: #0f766e; color: #ffffff; padding: 10px 16px; border-radius: 6px; text-decoration: none;">Open Interview Prep</a>
      </p>
    </div>
  `;
  return { subject, text, html };
}

export function buildFollowUpReminderTemplate(params: {
  name: string;
  company: string;
  roleTitle: string;
}): EmailTemplatePayload {
  const trackerUrl = `${env.CLIENT_URL}/applications`;
  const subject = `Follow-up reminder: ${params.roleTitle} at ${params.company}`;
  const text = `Hi ${params.name},\n\nToday is your scheduled follow-up date for ${params.roleTitle} at ${params.company}.\n\nOpen tracker to draft a follow-up email: ${trackerUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 560px;">
      <h2 style="color: #0f766e; margin-bottom: 8px;">Application follow-up reminder</h2>
      <p>Hi ${params.name},</p>
      <p>Today is your planned follow-up date for <strong>${params.roleTitle}</strong> at <strong>${params.company}</strong>.</p>
      <p style="margin-top: 16px;">
        <a href="${trackerUrl}" style="background: #0f766e; color: #ffffff; padding: 10px 16px; border-radius: 6px; text-decoration: none;">Open My Applications</a>
      </p>
    </div>
  `;
  return { subject, text, html };
}
