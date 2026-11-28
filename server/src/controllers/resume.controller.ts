import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/error.js';
import {
  analyzeUserResume,
  deleteUserResume,
  listUserResumes,
  syncResumeSkillsToProfile,
  uploadUserResume,
} from '../services/resume.service.js';

export async function listResumesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const resumes = await listUserResumes(req.user!.id);
    res.json({ resumes });
  } catch (err) {
    next(err);
  }
}

export async function uploadResumeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      throw new AppError(400, 'FILE_REQUIRED', 'Please attach a PDF file in the "file" field');
    }
    const resume = await uploadUserResume(req.user!.id, req.file);
    res.status(201).json({ resume });
  } catch (err) {
    next(err);
  }
}

export async function analyzeResumeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = req.body as { resumeId?: string; targetRole?: string };
    const resume = await analyzeUserResume(req.user!.id, body);
    res.json({ resume });
  } catch (err) {
    next(err);
  }
}

export async function syncResumeSkillsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await syncResumeSkillsToProfile(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function deleteResumeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await deleteUserResume(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}
