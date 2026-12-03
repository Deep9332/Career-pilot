import { z } from 'zod';
import { prisma } from '../config/prisma.js';

export const educationEntrySchema = z.object({
  degree: z.string().trim().min(1, 'Degree is required').max(120),
  institution: z.string().trim().min(1, 'Institution is required').max(160),
  year: z.string().trim().min(1, 'Year is required').max(20),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  location: z.string().trim().max(120).nullable().optional(),
  headline: z.string().trim().max(180).nullable().optional(),
  education: z.array(educationEntrySchema).max(10).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  experienceYears: z.coerce.number().int().min(0).max(50).optional(),
  experienceSummary: z.string().trim().max(2000).nullable().optional(),
  preferredRoles: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  preferredLocations: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  emailAlertsEnabled: z.boolean().optional(),
  statusEmailEnabled: z.boolean().optional(),
  minMatchScore: z.coerce.number().int().min(0).max(100).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/** Fetches the authenticated user's profile, connected auth providers, and active resume summary. */
export async function getUserProfile(userId: string) {
  const [user, profile, accounts, activeResume] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        emailVerified: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    }),
    prisma.profile.upsert({
      where: { userId },
      update: {},
      create: { userId },
    }),
    prisma.account.findMany({
      where: { userId },
      select: { providerId: true },
    }),
    prisma.resume.findFirst({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fileName: true,
        extractedSkills: true,
        updatedAt: true,
      },
    }),
  ]);

  const connectedProviders = Array.from(new Set(accounts.map((a) => a.providerId)));

  return { user, profile, connectedProviders, activeResume };
}

/** Updates user name and/or profile fields scoped strictly to the authenticated userId. */
export async function updateUserProfile(userId: string, input: UpdateProfileInput) {
  const { name, ...profileFields } = input;

  await prisma.$transaction(async (tx) => {
    if (name !== undefined) {
      await tx.user.update({
        where: { id: userId },
        data: { name },
      });
    }

    await tx.profile.upsert({
      where: { userId },
      update: {
        ...profileFields,
      },
      create: {
        userId,
        ...profileFields,
      },
    });
  });

  return getUserProfile(userId);
}
