import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import {
  createAdminJob,
  deleteAdminJob,
  getAdminLogs,
  getAdminOverview,
  listAdminJobs,
  listAdminUsers,
  toggleAdminJobActive,
  updateAdminUser,
  type adminCreateJobSchema,
  type adminUpdateUserSchema,
} from '../services/admin.service.js';
import { syncJobsFromSource } from '../services/job.service.js';

export async function adminOverviewHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const overview = await getAdminOverview();
    res.json({ overview });
  } catch (err) {
    next(err);
  }
}

export async function adminListUsersHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const users = await listAdminUsers();
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateUserHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await updateAdminUser(
      req.user!.id,
      String(req.params.id),
      req.body as z.infer<typeof adminUpdateUserSchema>
    );
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function adminListJobsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const jobs = await listAdminJobs();
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
}

export async function adminCreateJobHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const job = await createAdminJob(req.body as z.infer<typeof adminCreateJobSchema>);
    res.status(201).json({ job });
  } catch (err) {
    next(err);
  }
}

export async function adminToggleJobHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { isActive } = req.body as { isActive: boolean };
    const job = await toggleAdminJobActive(String(req.params.id), isActive);
    res.json({ job });
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteJobHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await deleteAdminJob(String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function adminSyncJobsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = req.body as { provider?: string; query?: string };
    const result = await syncJobsFromSource({
      provider: body.provider,
      query: body.query,
      triggeredById: req.user!.id,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function adminLogsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const logs = await getAdminLogs();
    res.json(logs);
  } catch (err) {
    next(err);
  }
}
