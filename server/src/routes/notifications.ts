import { NotificationType } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from '../controllers/notifications.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get(
  '/',
  validateRequest({
    query: z.object({
      type: z.nativeEnum(NotificationType).optional(),
    }),
  }),
  listNotificationsHandler
);

notificationsRouter.patch('/read-all', markAllNotificationsReadHandler);

notificationsRouter.patch(
  '/:id/read',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  markNotificationReadHandler
);
