import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import {
  createInterviewForUser,
  deleteInterviewForUser,
  evaluatePracticeAnswer,
  generatePrepForUser,
  listInterviewsForUser,
  updateInterviewForUser,
  type createInterviewSchema,
  type evaluateAnswerSchema,
  type generatePrepSchema,
  type updateInterviewSchema,
} from '../services/interview.service.js';

export async function listInterviewsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const interviews = await listInterviewsForUser(req.user!.id);
    res.json({ interviews });
  } catch (err) {
    next(err);
  }
}

export async function createInterviewHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const interview = await createInterviewForUser(
      req.user!.id,
      req.body as z.infer<typeof createInterviewSchema>
    );
    res.status(201).json({ interview });
  } catch (err) {
    next(err);
  }
}

export async function updateInterviewHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const interview = await updateInterviewForUser(
      req.user!.id,
      String(req.params.id),
      req.body as z.infer<typeof updateInterviewSchema>
    );
    res.json({ interview });
  } catch (err) {
    next(err);
  }
}

export async function deleteInterviewHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await deleteInterviewForUser(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function generatePrepHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await generatePrepForUser(
      req.user!.id,
      req.body as z.infer<typeof generatePrepSchema>
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function evaluateAnswerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const evaluation = await evaluatePracticeAnswer(
      req.body as z.infer<typeof evaluateAnswerSchema>
    );
    res.json({ evaluation });
  } catch (err) {
    next(err);
  }
}
