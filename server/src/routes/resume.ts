import { Router } from 'express';
import { z } from 'zod';
import {
  analyzeResumeHandler,
  deleteResumeHandler,
  listResumesHandler,
  syncResumeSkillsHandler,
  uploadResumeHandler,
} from '../controllers/resume.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadPdfMiddleware } from '../middleware/upload.js';
import { validateRequest } from '../middleware/validate.js';

export const resumeRouter = Router();

resumeRouter.use(requireAuth);

resumeRouter.get('/', listResumesHandler);
resumeRouter.post('/upload', uploadPdfMiddleware.single('file'), uploadResumeHandler);
resumeRouter.post(
  '/analyze',
  validateRequest({
    body: z.object({
      resumeId: z.string().min(1).optional(),
      targetRole: z.string().trim().max(120).optional(),
    }),
  }),
  analyzeResumeHandler
);
resumeRouter.post(
  '/:id/sync-skills',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  syncResumeSkillsHandler
);
resumeRouter.delete(
  '/:id',
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  deleteResumeHandler
);
