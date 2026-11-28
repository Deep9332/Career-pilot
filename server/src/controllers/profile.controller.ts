import type { NextFunction, Request, Response } from 'express';
import { getUserProfile, updateUserProfile, type UpdateProfileInput } from '../services/profile.service.js';

export async function getProfileHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getUserProfile(req.user!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function updateProfileHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await updateUserProfile(req.user!.id, req.body as UpdateProfileInput);
    res.json(data);
  } catch (err) {
    next(err);
  }
}
