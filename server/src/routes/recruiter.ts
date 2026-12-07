import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRecruiter } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createRecruiterJob,
  createRecruiterJobSchema,
  deleteRecruiterJob,
  getRecruiterDashboard,
  onboardRecruiterAccount,
  onboardRecruiterSchema,
  toggleRecruiterJobActive,
  updateRecruiterApplicantSchema,
  updateRecruiterApplicantStatus,
} from '../services/recruiter.service.js';

export const recruiterRouter = Router();

recruiterRouter.use(requireAuth);

recruiterRouter.post(
  '/onboard',
  validateRequest({ body: onboardRecruiterSchema }),
  async (req, res, next) => {
    try {
      const result = await onboardRecruiterAccount(req.user!.id, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

recruiterRouter.get('/dashboard', requireRecruiter, async (req, res, next) => {
  try {
    const data = await getRecruiterDashboard(req.user!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

recruiterRouter.put(
  '/profile',
  requireRecruiter,
  validateRequest({ body: onboardRecruiterSchema }),
  async (req, res, next) => {
    try {
      const result = await onboardRecruiterAccount(req.user!.id, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

recruiterRouter.post(
  '/jobs',
  requireRecruiter,
  validateRequest({ body: createRecruiterJobSchema }),
  async (req, res, next) => {
    try {
      const job = await createRecruiterJob(req.user!.id, req.body);
      res.status(201).json({ job });
    } catch (err) {
      next(err);
    }
  }
);

recruiterRouter.patch(
  '/jobs/:id',
  requireRecruiter,
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: z.object({ isActive: z.boolean() }),
  }),
  async (req, res, next) => {
    try {
      const job = await toggleRecruiterJobActive(
        req.user!.id,
        req.user!.role,
        String(req.params.id),
        req.body.isActive
      );
      res.json({ job });
    } catch (err) {
      next(err);
    }
  }
);

recruiterRouter.delete(
  '/jobs/:id',
  requireRecruiter,
  validateRequest({ params: z.object({ id: z.string().min(1) }) }),
  async (req, res, next) => {
    try {
      const result = await deleteRecruiterJob(
        req.user!.id,
        req.user!.role,
        String(req.params.id)
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

recruiterRouter.patch(
  '/applications/:id',
  requireRecruiter,
  validateRequest({
    params: z.object({ id: z.string().min(1) }),
    body: updateRecruiterApplicantSchema,
  }),
  async (req, res, next) => {
    try {
      const result = await updateRecruiterApplicantStatus(
        req.user!.id,
        req.user!.role,
        String(req.params.id),
        req.body
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);
