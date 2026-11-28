import { analyzeResumeWithAI } from '../ai/resume-analyzer.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/error.js';
import { extractPdfText } from '../utils/pdf.js';
import { getResumeStorage } from '../utils/storage.js';

const resumeSelect = {
  id: true,
  userId: true,
  fileName: true,
  fileSizeBytes: true,
  mimeType: true,
  extractedText: true,
  extractedSkills: true,
  strengths: true,
  missingInfo: true,
  suggestions: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

/** Lists all resumes belonging to the authenticated user, newest first. */
export async function listUserResumes(userId: string) {
  return prisma.resume.findMany({
    where: { userId },
    select: resumeSelect,
    orderBy: { createdAt: 'desc' },
  });
}

/** Validates, extracts text, privately stores, and records an uploaded PDF resume. */
export async function uploadUserResume(userId: string, file: Express.Multer.File) {
  const extractedText = await extractPdfText(file.buffer);
  const storage = getResumeStorage();
  const storageKey = await storage.save({
    userId,
    buffer: file.buffer,
    extension: 'pdf',
  });

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.resume.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      return tx.resume.create({
        data: {
          userId,
          fileName: file.originalname.slice(0, 180),
          storageKey,
          fileSizeBytes: file.size,
          mimeType: 'application/pdf',
          extractedText,
          isActive: true,
        },
        select: resumeSelect,
      });
    });
  } catch (err) {
    await storage.delete(storageKey).catch(() => {});
    throw err;
  }
}

/** Runs structured AI analysis on the specified (or active) resume and persists results. */
export async function analyzeUserResume(
  userId: string,
  params: { resumeId?: string; targetRole?: string }
) {
  const resume = params.resumeId
    ? await prisma.resume.findFirst({ where: { id: params.resumeId, userId } })
    : await prisma.resume.findFirst({
        where: { userId },
        orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      });

  if (!resume) {
    throw new AppError(404, 'RESUME_NOT_FOUND', 'Please upload a PDF resume first');
  }

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { preferredRoles: true },
  });

  const analysis = await analyzeResumeWithAI({
    resumeText: resume.extractedText,
    preferredRoles: profile?.preferredRoles ?? [],
    targetRole: params.targetRole,
  });

  return prisma.resume.update({
    where: { id: resume.id },
    data: {
      extractedSkills: analysis.extractedSkills,
      strengths: analysis.strengths,
      missingInfo: analysis.missingInfo,
      suggestions: analysis.suggestions,
    },
    select: resumeSelect,
  });
}

/** Merges extracted resume skills into the user's Profile.skills without duplicates. */
export async function syncResumeSkillsToProfile(userId: string, resumeId: string) {
  const resume = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    select: { id: true, extractedSkills: true },
  });

  if (!resume) {
    throw new AppError(404, 'RESUME_NOT_FOUND', 'Resume not found');
  }

  if (resume.extractedSkills.length === 0) {
    throw new AppError(
      400,
      'NO_EXTRACTED_SKILLS',
      'Run resume analysis first before syncing skills to your profile'
    );
  }

  const profile = await prisma.profile.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  const existingLower = new Set(profile.skills.map((s) => s.toLowerCase()));
  const merged = [...profile.skills];
  let addedCount = 0;

  for (const skill of resume.extractedSkills) {
    if (!existingLower.has(skill.toLowerCase())) {
      existingLower.add(skill.toLowerCase());
      merged.push(skill);
      addedCount++;
    }
  }

  const updatedProfile = await prisma.profile.update({
    where: { userId },
    data: { skills: merged.slice(0, 50) },
  });

  return { profile: updatedProfile, addedCount };
}

/** Deletes a user-owned resume from both private storage and PostgreSQL. */
export async function deleteUserResume(userId: string, resumeId: string) {
  const existing = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
  });

  if (!existing) {
    throw new AppError(404, 'RESUME_NOT_FOUND', 'Resume not found');
  }

  const storage = getResumeStorage();
  await storage.delete(existing.storageKey);

  await prisma.$transaction(async (tx) => {
    await tx.resume.delete({ where: { id: existing.id } });

    if (existing.isActive) {
      const latest = await tx.resume.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      if (latest) {
        await tx.resume.update({
          where: { id: latest.id },
          data: { isActive: true },
        });
      }
    }
  });

  return { deletedId: existing.id };
}
