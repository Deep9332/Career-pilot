import { ApplicationStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import {
  createApplicationHandler,
  deleteApplicationHandler,
  listApplicationsHandler,
  updateApplicationHandler,
} from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createApplicationSchema,
  updateApplicationSchema,
} from '../services/application.service.js';

export const applicationsRouter = Router();

applicationsRouter.use(requireAuth);

applicationsRouter.get(
  '/',
  validateRequest({
    query: z.object({
      status: z.nativeEnum(ApplicationStatus).optional(),
      search: z.string().optional(),
    }),
  }),
  listApplicationsHandler
);

applicationsRouter.post(
  '/',
  validateRequest({ body: createApplicationSchema }),
  createApplicationHandler
);

applicationsRouter.put(
  '/:id',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: updateApplicationSchema,
  }),
  updateApplicationHandler
);

applicationsRouter.delete(
  '/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  deleteApplicationHandler
);
