import type { ApplicationStatus } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import {
  createApplicationForUser,
  deleteApplicationForUser,
  listApplicationsForUser,
  polishEmailForUser,
  updateApplicationForUser,
  type createApplicationSchema,
  type emailPolishInputSchema,
  type updateApplicationSchema,
} from '../services/application.service.js';
import type { z } from 'zod';

export async function listApplicationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const q = req.query as { status?: ApplicationStatus; search?: string };
    const applications = await listApplicationsForUser(req.user!.id, q);
    res.json({ applications });
  } catch (err) {
    next(err);
  }
}

export async function createApplicationHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const application = await createApplicationForUser(
      req.user!.id,
      req.body as z.infer<typeof createApplicationSchema>
    );
    res.status(201).json({ application });
  } catch (err) {
    next(err);
  }
}

export async function updateApplicationHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const application = await updateApplicationForUser(
      req.user!.id,
      String(req.params.id),
      req.body as z.infer<typeof updateApplicationSchema>
    );
    res.json({ application });
  } catch (err) {
    next(err);
  }
}

export async function deleteApplicationHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await deleteApplicationForUser(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function polishEmailHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await polishEmailForUser(
      req.user!.id,
      req.body as z.infer<typeof emailPolishInputSchema>
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}
