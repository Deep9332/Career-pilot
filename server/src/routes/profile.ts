import { Router } from 'express';
import { getProfileHandler, updateProfileHandler } from '../controllers/profile.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { updateProfileSchema } from '../services/profile.service.js';

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get('/', getProfileHandler);
profileRouter.put('/', validateRequest({ body: updateProfileSchema }), updateProfileHandler);
