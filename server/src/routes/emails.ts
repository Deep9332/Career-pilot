import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  deleteUserInboxEmail,
  listUserInboxEmails,
  receiveInboundEmail,
  receiveInboundEmailSchema,
  syncGmailInbox,
} from '../services/email-inbox.service.js';

export const emailsRouter = Router();

/**
 * Public SendGrid Inbound Parse / external webhook endpoint.
 * Accepts JSON or form-style fields (from, subject, text, to).
 */
emailsRouter.post('/inbound', async (req, res, next) => {
  try {
    const raw = req.body as Record<string, unknown>;
    const senderRaw = String(raw.senderEmail || raw.from || '').trim();
    const emailMatch = senderRaw.match(/<([^>]+)>/);
    const senderEmail = (emailMatch ? emailMatch[1] : senderRaw).trim();
    const senderName =
      String(raw.senderName || '').trim() ||
      (emailMatch ? senderRaw.replace(/<[^>]+>/, '').trim() : undefined);

    const parsed = receiveInboundEmailSchema.parse({
      senderName,
      senderEmail,
      recipientEmail: raw.recipientEmail || raw.to || undefined,
      subject: String(raw.subject || '(No Subject)'),
      body: String(raw.body || raw.text || raw.html || ''),
    });

    const record = await receiveInboundEmail(parsed);
    res.status(201).json({ email: record });
  } catch (err) {
    next(err);
  }
});

emailsRouter.use(requireAuth);

emailsRouter.get('/inbox', async (req, res, next) => {
  try {
    const emails = await listUserInboxEmails(req.user!.id, req.user!.email);
    res.json({ emails });
  } catch (err) {
    next(err);
  }
});

emailsRouter.post(
  '/receive',
  validateRequest({ body: receiveInboundEmailSchema }),
  async (req, res, next) => {
    try {
      const email = await receiveInboundEmail(req.body, req.user!.id);
      res.status(201).json({ email });
    } catch (err) {
      next(err);
    }
  }
);

emailsRouter.post('/sync-gmail', async (_req, res, next) => {
  try {
    const result = await syncGmailInbox();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

emailsRouter.delete(
  '/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  async (req, res, next) => {
    try {
      const result = await deleteUserInboxEmail(
        req.user!.id,
        req.user!.email,
        String(req.params.id)
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

