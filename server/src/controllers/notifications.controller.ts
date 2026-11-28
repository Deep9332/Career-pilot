import type { NextFunction, Request, Response } from 'express';
import { NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/error.js';

export async function listNotificationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const typeFilter = req.query.type as NotificationType | undefined;
    const where = {
      userId: req.user!.id,
      ...(typeFilter ? { type: typeFilter } : {}),
    };

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.notification.count({
        where: { userId: req.user!.id, readAt: null },
      }),
    ]);

    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationReadHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const existing = await prisma.notification.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }

    const notification = await prisma.notification.update({
      where: { id: existing.id },
      data: { readAt: new Date() },
    });
    res.json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsReadHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await prisma.notification.updateMany({
      where: { userId: req.user!.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ updatedCount: result.count });
  } catch (err) {
    next(err);
  }
}
