import type { NextFunction, Request, Response } from 'express';
import {
  easyApplyForJob,
  generateJobSkillRoadmap,
  getJobDetailsForUser,
  getOrComputeJobMatch,
  listJobsForUser,
  listSavedJobsForUser,
  saveJobForUser,
  syncJobsFromSource,
  unsaveJobForUser,
} from '../services/job.service.js';

export async function listJobsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const q = req.query as Record<string, unknown>;
    const result = await listJobsForUser(req.user!.id, {
      search: typeof q.search === 'string' ? q.search : undefined,
      location: typeof q.location === 'string' ? q.location : undefined,
      workMode: typeof q.workMode === 'string' ? q.workMode : undefined,
      savedOnly: q.savedOnly === true || q.savedOnly === 'true',
      directOnly: q.directOnly === true || q.directOnly === 'true',
      matchPreferences: q.matchPreferences === true || q.matchPreferences === 'true',
      recommendedOnly: q.recommendedOnly === true || q.recommendedOnly === 'true',
      sort: q.sort === 'best_match' ? 'best_match' : 'newest',
      page: Number(q.page) || 1,
      limit: Number(q.limit) || 12,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listSavedJobsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const jobs = await listSavedJobsForUser(req.user!.id);
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
}

export async function syncJobsHandler(req: Request, res: Response, next: NextFunction) {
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

export async function getJobDetailsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await getJobDetailsForUser(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function saveJobHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await saveJobForUser(req.user!.id, String(req.params.id));
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function unsaveJobHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await unsaveJobForUser(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getJobMatchHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const refresh = req.query.refresh === 'true';
    const result = await getOrComputeJobMatch(req.user!.id, String(req.params.id), refresh);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function generateJobRoadmapHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await generateJobSkillRoadmap(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function easyApplyHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = req.body as { resumeId?: string; coverLetter?: string; notes?: string };
    const result = await easyApplyForJob(req.user!.id, String(req.params.id), body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
