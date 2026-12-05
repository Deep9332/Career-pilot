import { Router } from 'express';
import { z } from 'zod';
import {
  adminCreateJobHandler,
  adminDeleteJobHandler,
  adminListJobsHandler,
  adminListUsersHandler,
  adminLogsHandler,
  adminOverviewHandler,
  adminSyncJobsHandler,
  adminToggleJobHandler,
  adminUpdateUserHandler,
} from '../controllers/admin.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { InboundEmailStatus } from '@prisma/client';
import { adminCreateJobSchema, adminUpdateUserSchema } from '../services/admin.service.js';
import {
  adminReplyEmailSchema,
  adminReplyToInboundEmail,
  deleteAdminInboundEmail,
  generateAdminReplyDraft,
  listAdminInboundEmails,
  syncGmailInbox,
  updateEmailAutoReplyRule,
  updateEmailRuleSchema,
} from '../services/email-inbox.service.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/ping', (req, res) => {
  res.json({
    ok: true,
    role: req.user?.role,
    adminEmail: req.user?.email,
  });
});

adminRouter.get('/overview', adminOverviewHandler);
adminRouter.get('/users', adminListUsersHandler);
adminRouter.patch(
  '/users/:id',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: adminUpdateUserSchema,
  }),
  adminUpdateUserHandler
);

adminRouter.get('/jobs', adminListJobsHandler);
adminRouter.post(
  '/jobs',
  validateRequest({ body: adminCreateJobSchema }),
  adminCreateJobHandler
);
adminRouter.patch(
  '/jobs/:id',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: z.object({ isActive: z.boolean() }),
  }),
  adminToggleJobHandler
);
adminRouter.delete(
  '/jobs/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  adminDeleteJobHandler
);
adminRouter.post(
  '/jobs/sync',
  validateRequest({
    body: z.object({
      provider: z
        .enum(['all', 'remotive', 'remoteok', 'jobicy', 'himalayas', 'workingnomads', 'arbeitnow', 'adzuna'])
        .optional(),
      query: z.string().trim().max(100).optional(),
    }),
  }),
  adminSyncJobsHandler
);

adminRouter.get('/logs', adminLogsHandler);

adminRouter.get('/emails', async (req, res, next) => {
  try {
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const statusFilter =
      rawStatus && Object.values(InboundEmailStatus).includes(rawStatus as InboundEmailStatus)
        ? (rawStatus as InboundEmailStatus)
        : undefined;
    const data = await listAdminInboundEmails(statusFilter);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/emails/:id/reply',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: adminReplyEmailSchema,
  }),
  async (req, res, next) => {
    try {
      const email = await adminReplyToInboundEmail({
        emailId: String(req.params.id),
        adminName: req.user!.name,
        replySubject: req.body.replySubject,
        replyBody: req.body.replyBody,
      });
      res.json({ email });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/emails/:id/ai-draft',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  async (req, res, next) => {
    try {
      const draft = await generateAdminReplyDraft(String(req.params.id));
      res.json({ draft });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  '/email-rules',
  validateRequest({ body: updateEmailRuleSchema }),
  async (req, res, next) => {
    try {
      const rule = await updateEmailAutoReplyRule(req.body);
      res.json({ rule });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post('/emails/sync-gmail', async (_req, res, next) => {
  try {
    const result = await syncGmailInbox();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete(
  '/emails/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  async (req, res, next) => {
    try {
      const result = await deleteAdminInboundEmail(String(req.params.id));
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);
