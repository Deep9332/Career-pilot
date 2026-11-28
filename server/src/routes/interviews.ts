import { Router } from 'express';
import { z } from 'zod';
import {
  createInterviewHandler,
  deleteInterviewHandler,
  evaluateAnswerHandler,
  generatePrepHandler,
  listInterviewsHandler,
  updateInterviewHandler,
} from '../controllers/interview.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createInterviewSchema,
  evaluateAnswerSchema,
  generatePrepSchema,
  updateInterviewSchema,
} from '../services/interview.service.js';

export const interviewsRouter = Router();

interviewsRouter.use(requireAuth);

interviewsRouter.get('/', listInterviewsHandler);
interviewsRouter.post(
  '/',
  validateRequest({ body: createInterviewSchema }),
  createInterviewHandler
);
interviewsRouter.post(
  '/generate-prep',
  validateRequest({ body: generatePrepSchema }),
  generatePrepHandler
);
interviewsRouter.post(
  '/evaluate-answer',
  validateRequest({ body: evaluateAnswerSchema }),
  evaluateAnswerHandler
);
interviewsRouter.put(
  '/:id',
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: updateInterviewSchema,
  }),
  updateInterviewHandler
);
interviewsRouter.delete(
  '/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  deleteInterviewHandler
);
