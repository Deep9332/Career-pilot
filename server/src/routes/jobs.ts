import { Router } from 'express';
import { z } from 'zod';
import {
  easyApplyHandler,
  generateJobRoadmapHandler,
  getJobDetailsHandler,
  getJobMatchHandler,
  listJobsHandler,
  listSavedJobsHandler,
  saveJobHandler,
  syncJobsHandler,
  unsaveJobHandler,
} from '../controllers/job.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const jobsRouter = Router();

jobsRouter.use(requireAuth);

jobsRouter.get(
  '/',
  validateRequest({
    query: z.object({
      search: z.string().optional(),
      location: z.string().optional(),
      workMode: z.string().optional(),
      savedOnly: z.enum(['true', 'false']).optional(),
      directOnly: z.enum(['true', 'false']).optional(),
      matchPreferences: z.enum(['true', 'false']).optional(),
      recommendedOnly: z.enum(['true', 'false']).optional(),
      sort: z.enum(['newest', 'best_match']).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(12),
    }),
  }),
  listJobsHandler
);

jobsRouter.get('/saved', listSavedJobsHandler);

jobsRouter.post(
  '/sync',
  validateRequest({
    body: z.object({
      provider: z
        .enum(['all', 'remotive', 'remoteok', 'jobicy', 'himalayas', 'workingnomads', 'arbeitnow', 'adzuna'])
        .optional(),
      query: z.string().trim().max(100).optional(),
    }),
  }),
  syncJobsHandler
);

jobsRouter.get(
  '/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  getJobDetailsHandler
);

jobsRouter.post(
  '/:id/save',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  saveJobHandler
);

jobsRouter.delete(
  '/:id/save',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  unsaveJobHandler
);

jobsRouter.get(
  '/:id/match',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    query: z.object({ refresh: z.enum(['true', 'false']).optional() }),
  }),
  getJobMatchHandler
);

jobsRouter.post(
  '/:id/roadmap',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  generateJobRoadmapHandler
);

jobsRouter.post(
  '/:id/apply',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: z.object({
      resumeId: z.string().min(1).optional(),
      coverLetter: z.string().max(6000).optional(),
      notes: z.string().max(2000).optional(),
    }),
  }),
  easyApplyHandler
);
