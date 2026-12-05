import { Prisma } from '@prisma/client';
import {
  analyzeResumeFallback,
  analyzeResumeWithAI,
  type ResumeAnalysisResult,
} from '../ai/resume-analyzer.js';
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

export interface AutoSyncSummary {
  addedSkillsCount: number;
  updatedFields: string[];
  analysisMode: 'ai' | 'keyword';
}

/** Merges extracted resume skills and populates empty profile fields without overwriting manual edits. */
async function applyAnalysisToProfile(
  userId: string,
  analysis: ResumeAnalysisResult
): Promise<{ addedSkillsCount: number; updatedFields: string[] }> {
  const profile = await prisma.profile.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  const existingLower = new Set(profile.skills.map((s) => s.toLowerCase()));
  const mergedSkills = [...profile.skills];
  let addedSkillsCount = 0;

  for (const skill of analysis.extractedSkills) {
    const trimmed = skill.trim();
    if (!trimmed) continue;
    if (!existingLower.has(trimmed.toLowerCase())) {
      existingLower.add(trimmed.toLowerCase());
      mergedSkills.push(trimmed);
      addedSkillsCount++;
    }
  }

  const updateData: Prisma.ProfileUpdateInput = {};
  const updatedFields: string[] = [];

  if (addedSkillsCount > 0) {
    updateData.skills = mergedSkills.slice(0, 50);
    updatedFields.push('skills');
  }

  if (!profile.headline?.trim() && analysis.suggestedHeadline?.trim()) {
    updateData.headline = analysis.suggestedHeadline.trim().slice(0, 180);
    updatedFields.push('headline');
  }

  if (!profile.location?.trim() && analysis.location?.trim()) {
    updateData.location = analysis.location.trim().slice(0, 120);
    updatedFields.push('location');
  }

  if (profile.preferredLocations.length === 0 && analysis.location?.trim()) {
    updateData.preferredLocations = [analysis.location.trim().slice(0, 80)];
    updatedFields.push('preferredLocations');
  }

  if (
    profile.experienceYears === 0 &&
    typeof analysis.experienceYears === 'number' &&
    analysis.experienceYears > 0
  ) {
    updateData.experienceYears = Math.min(50, Math.max(0, Math.round(analysis.experienceYears)));
    updatedFields.push('experienceYears');
  }

  if (!profile.experienceSummary?.trim() && analysis.experienceSummary?.trim()) {
    updateData.experienceSummary = analysis.experienceSummary.trim().slice(0, 2000);
    updatedFields.push('experienceSummary');
  }

  if (profile.preferredRoles.length === 0 && analysis.suggestedRoles?.length) {
    updateData.preferredRoles = analysis.suggestedRoles.slice(0, 5);
    updatedFields.push('preferredRoles');
  }

  const validExistingEdu = Array.isArray(profile.education)
    ? profile.education.filter(
        (e) =>
          e &&
          typeof e === 'object' &&
          'degree' in e &&
          typeof (e as { degree?: string }).degree === 'string' &&
          Boolean((e as { degree?: string }).degree?.trim())
      )
    : [];
  if (validExistingEdu.length === 0 && analysis.education?.length) {
    updateData.education = analysis.education.slice(0, 5) as unknown as Prisma.InputJsonValue;
    updatedFields.push('education');
  }

  if (Object.keys(updateData).length > 0) {
    await prisma.profile.update({
      where: { userId },
      data: updateData,
    });
  }

  return { addedSkillsCount, updatedFields };
}

async function runAnalysisWithFallback(params: {
  resumeText: string;
  preferredRoles: string[];
  targetRole?: string;
}): Promise<{ analysis: ResumeAnalysisResult; mode: 'ai' | 'keyword' }> {
  try {
    const analysis = await analyzeResumeWithAI(params);
    return { analysis, mode: 'ai' };
  } catch (err) {
    console.warn('AI resume analysis unavailable; using deterministic skill extractor:', err);
    return { analysis: analyzeResumeFallback(params.resumeText), mode: 'keyword' };
  }
}

/** Lists all resumes belonging to the authenticated user, newest first. */
export async function listUserResumes(userId: string) {
  return prisma.resume.findMany({
    where: { userId },
    select: resumeSelect,
    orderBy: { createdAt: 'desc' },
  });
}

/** Validates, extracts text, privately stores, auto-analyzes, and syncs skills to Profile. */
export async function uploadUserResume(userId: string, file: Express.Multer.File) {
  const extractedText = await extractPdfText(file.buffer);
  const storage = getResumeStorage();
  const storageKey = await storage.save({
    userId,
    buffer: file.buffer,
    extension: 'pdf',
  });

  let createdResume;
  try {
    createdResume = await prisma.$transaction(async (tx) => {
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

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { preferredRoles: true },
  });

  const { analysis, mode } = await runAnalysisWithFallback({
    resumeText: extractedText,
    preferredRoles: profile?.preferredRoles ?? [],
  });

  const updatedResume = await prisma.resume.update({
    where: { id: createdResume.id },
    data: {
      extractedSkills: analysis.extractedSkills,
      strengths: analysis.strengths,
      missingInfo: analysis.missingInfo,
      suggestions: analysis.suggestions,
    },
    select: resumeSelect,
  });

  const syncResult = await applyAnalysisToProfile(userId, analysis);

  return {
    resume: updatedResume,
    autoSynced: {
      ...syncResult,
      analysisMode: mode,
    } satisfies AutoSyncSummary,
  };
}

/** Runs structured AI analysis (with deterministic fallback) on a resume and syncs to Profile. */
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

  const { analysis, mode } = await runAnalysisWithFallback({
    resumeText: resume.extractedText,
    preferredRoles: profile?.preferredRoles ?? [],
    targetRole: params.targetRole,
  });

  const updatedResume = await prisma.resume.update({
    where: { id: resume.id },
    data: {
      extractedSkills: analysis.extractedSkills,
      strengths: analysis.strengths,
      missingInfo: analysis.missingInfo,
      suggestions: analysis.suggestions,
    },
    select: resumeSelect,
  });

  const syncResult = await applyAnalysisToProfile(userId, analysis);

  return {
    resume: updatedResume,
    autoSynced: {
      ...syncResult,
      analysisMode: mode,
    } satisfies AutoSyncSummary,
  };
}

/** Merges extracted resume skills and profile details (education, location, summary, roles) into Profile. */
export async function syncResumeSkillsToProfile(userId: string, resumeId: string) {
  const resume = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    select: { id: true, extractedSkills: true, extractedText: true },
  });

  if (!resume) {
    throw new AppError(404, 'RESUME_NOT_FOUND', 'Resume not found');
  }

  const fallbackDetails = analyzeResumeFallback(resume.extractedText || '');
  const mergedSkills = Array.from(
    new Set([...resume.extractedSkills, ...fallbackDetails.extractedSkills])
  );

  if (mergedSkills.length === 0 && !fallbackDetails.education?.length && !fallbackDetails.location) {
    throw new AppError(
      400,
      'NO_EXTRACTED_SKILLS',
      'Run resume analysis first before syncing details to your profile'
    );
  }

  const { addedSkillsCount, updatedFields } = await applyAnalysisToProfile(userId, {
    ...fallbackDetails,
    extractedSkills: mergedSkills,
  });

  const updatedProfile = await prisma.profile.findUniqueOrThrow({
    where: { userId },
  });

  return { profile: updatedProfile, addedCount: addedSkillsCount, updatedFields };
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
