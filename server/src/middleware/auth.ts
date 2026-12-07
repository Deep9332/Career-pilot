import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../lib/auth.js';
import { AppError } from '../middleware/error.js';

/** Ensures an active, non-blocked Better Auth session and attaches req.user & req.session. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const result = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!result?.user || !result?.session) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    const userRole = (result.user.role as Role | undefined) ?? 'USER';
    const isActive = result.user.isActive !== false;

    if (!isActive) {
      return next(
        new AppError(403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated by an administrator')
      );
    }

    req.user = {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      emailVerified: result.user.emailVerified,
      image: result.user.image,
      role: userRole,
      isActive,
    };
    req.session = {
      id: result.session.id,
      userId: result.session.userId,
      expiresAt: result.session.expiresAt,
      token: result.session.token,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/** Restricts route access to Platform Admin users (role === ADMIN). */
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }

  if (req.user.role !== 'ADMIN') {
    return next(new AppError(403, 'FORBIDDEN', 'Admin access required'));
  }

  return next();
}

/** Restricts route access to Company Recruiters (or Platform Admins). */
export function requireRecruiter(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }

  if (req.user.role !== 'RECRUITER' && req.user.role !== 'ADMIN') {
    return next(new AppError(403, 'FORBIDDEN', 'Recruiter account required'));
  }

  return next();
}
