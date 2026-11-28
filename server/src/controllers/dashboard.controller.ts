import type { NextFunction, Request, Response } from 'express';
import { getUserDashboardData } from '../services/dashboard.service.js';

export async function getDashboardHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getUserDashboardData(req.user!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}
