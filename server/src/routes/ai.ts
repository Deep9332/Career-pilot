import { Router } from 'express';
import { polishEmailHandler } from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { emailPolishInputSchema } from '../services/application.service.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.post(
  '/email-polish',
  validateRequest({ body: emailPolishInputSchema }),
  polishEmailHandler
);
