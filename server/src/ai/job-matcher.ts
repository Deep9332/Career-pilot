import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const jobMatchSchema = z.object({
  matchScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe('Estimated compatibility percentage from 0 to 100 based on skills and experience'),
  matchingSkills: z
    .array(z.string().trim().min(1))
    .describe('Skills present in the candidate profile or resume that align with the job'),
  missingSkills: z
    .array(z.string().trim().min(1))
    .describe('Important skills or tools required by the job that are missing or unclear in candidate data'),
  suggestions: z
    .array(z.string().trim().min(1))
    .describe('3 to 5 concrete suggestions to improve fit for this specific role'),
});

export type JobMatchResult = z.infer<typeof jobMatchSchema>;

export const learningRoadmapSchema = z.object({
  summary: z.string().trim().min(1),
  days: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        focusTopic: z.string().trim().min(1),
        tasks: z.array(z.string().trim().min(1)).min(1).max(4),
      })
    )
    .length(7),
});

export type LearningRoadmapResult = z.infer<typeof learningRoadmapSchema>;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasSkillInText(haystack: string, skill: string): boolean {
  const clean = skill.trim();
  if (!clean) return false;
  if (clean.length <= 3 || clean.includes('+') || clean.includes('#') || clean.includes('.')) {
    return new RegExp(`(^|[^a-z0-9])${escapeRegex(clean)}($|[^a-z0-9])`, 'i').test(haystack);
  }
  return haystack.toLowerCase().includes(clean.toLowerCase());
}

function computeJobMatchFallback(params: {
  jobTitle: string;
  company: string;
  description: string;
  requiredSkills: string[];
  profileSkills: string[];
  resumeText?: string;
}): JobMatchResult {
  const candidateCorpus = `${params.profileSkills.join(' ')} ${params.resumeText || ''}`;
  const jobCorpus = `${params.jobTitle} ${params.requiredSkills.join(' ')} ${params.description}`;

  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];
  const seen = new Set<string>();

  for (const reqSkill of params.requiredSkills) {
    const key = reqSkill.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (hasSkillInText(candidateCorpus, reqSkill)) {
      matchingSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  for (const profSkill of params.profileSkills) {
    const key = profSkill.toLowerCase();
    if (seen.has(key)) continue;
    if (hasSkillInText(jobCorpus, profSkill)) {
      seen.add(key);
      matchingSkills.push(profSkill);
    }
  }

  const totalRequired = Math.max(params.requiredSkills.length, 4);
  const overlapRatio = matchingSkills.length / totalRequired;
  const matchScore = Math.max(
    18,
    Math.min(95, Math.round(25 + Math.min(1, overlapRatio) * 65))
  );

  const suggestions: string[] = [];
  if (missingSkills.length > 0) {
    suggestions.push(
      `Highlight or build quick hands-on familiarity with ${missingSkills.slice(0, 3).join(', ')} before applying to ${params.company}.`
    );
  }
  if (matchingSkills.length > 0) {
    suggestions.push(
      `Feature your ${matchingSkills.slice(0, 3).join(', ')} projects near the top of your resume with measurable outcomes.`
    );
  } else {
    suggestions.push(
      `Add role-specific keywords from the ${params.jobTitle} description into your Profile skills and resume summary.`
    );
  }
  suggestions.push(
    `Tailor a short cover note explaining why your background fits ${params.company}’s ${params.jobTitle} team.`
  );

  return {
    matchScore,
    matchingSkills: matchingSkills.slice(0, 12),
    missingSkills: missingSkills.slice(0, 10),
    suggestions,
  };
}

function generateSkillRoadmapFallback(params: {
  jobTitle: string;
  missingSkills: string[];
  currentSkills: string[];
}): LearningRoadmapResult {
  const gaps = params.missingSkills.length > 0 ? params.missingSkills : ['Core Role Fundamentals', 'System Workflow', 'Practical Portfolio'];
  const skillAt = (idx: number) => gaps[idx % gaps.length];

  return {
    summary: `Focused 7-day preparation plan to bridge your key skill gaps (${gaps.slice(0, 4).join(', ')}) for the ${params.jobTitle} role.`,
    days: [
      {
        day: 1,
        focusTopic: `Core Fundamentals: ${skillAt(0)}`,
        tasks: [
          `Review official documentation and core terminology for ${skillAt(0)}.`,
          `List 3 real-world use cases of ${skillAt(0)} in ${params.jobTitle} workflows.`,
        ],
      },
      {
        day: 2,
        focusTopic: `Hands-On Practice: ${skillAt(0)} & ${skillAt(1)}`,
        tasks: [
          `Complete a 60-minute guided exercise using ${skillAt(0)}.`,
          `Explore how ${skillAt(1)} complements your existing skills (${params.currentSkills.slice(0, 3).join(', ') || 'fundamentals'}).`,
        ],
      },
      {
        day: 3,
        focusTopic: `Deep Dive: ${skillAt(1)}`,
        tasks: [
          `Build a focused mini-feature or case study demonstrating ${skillAt(1)}.`,
          'Document key decisions, edge cases, and trade-offs in clear bullet points.',
        ],
      },
      {
        day: 4,
        focusTopic: `Applied Integration: ${skillAt(2)}`,
        tasks: [
          `Practice combining ${skillAt(0)}, ${skillAt(1)}, and ${skillAt(2)} in one end-to-end workflow.`,
          'Test error handling, validation, and performance edge cases.',
        ],
      },
      {
        day: 5,
        focusTopic: 'Portfolio & Resume Alignment',
        tasks: [
          `Add your mini-project and newly practiced skills (${gaps.slice(0, 3).join(', ')}) to your resume.`,
          'Write 2 quantified achievement bullets tailored to this job description.',
        ],
      },
      {
        day: 6,
        focusTopic: `Mock Interview Prep for ${params.jobTitle}`,
        tasks: [
          `Practice explaining ${skillAt(0)} and ${skillAt(1)} clearly in under 2 minutes.`,
          'Use CareerPilot Interview Prep to test your answers and review feedback.',
        ],
      },
      {
        day: 7,
        focusTopic: 'Final Polish & Application Submission',
        tasks: [
          'Review the full job description checklist and ensure every key requirement is addressed.',
          'Generate a tailored cover letter via Email Polish and submit your application.',
        ],
      },
    ],
  };
}

/** Evaluates resume/profile skills against a job description via AI with deterministic fallback. */
export async function computeJobMatchWithAI(params: {
  jobTitle: string;
  company: string;
  description: string;
  requiredSkills: string[];
  profileSkills: string[];
  resumeText?: string;
}): Promise<JobMatchResult> {
  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: jobMatchSchema,
      prompt: [
        'Compare the candidate skills and resume text against the job description below.',
        'Be realistic and conservative. Only count matchingSkills that genuinely appear in candidate skills or resume text.',
        '',
        `Job Title: ${params.jobTitle}`,
        `Company: ${params.company}`,
        `Listed Job Tags: ${params.requiredSkills.join(', ') || 'None'}`,
        `Job Description: ${params.description.slice(0, 8000)}`,
        '',
        `Candidate Profile Skills: ${params.profileSkills.join(', ') || 'None listed'}`,
        `Candidate Resume Excerpt: ${(params.resumeText || 'No resume uploaded').slice(0, 6000)}`,
      ].join('\n'),
    });

    return object;
  } catch (err) {
    console.warn('AI job match unavailable; using deterministic compatibility analyzer:', err);
    return computeJobMatchFallback(params);
  }
}

/** Generates a practical 7-day learning checklist targeting a job's missing skills. */
export async function generateSkillRoadmapWithAI(params: {
  jobTitle: string;
  missingSkills: string[];
  currentSkills: string[];
}): Promise<LearningRoadmapResult> {
  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: learningRoadmapSchema,
      prompt: [
        'Create a focused 7-day learning checklist to help a candidate bridge their missing skills for a target job.',
        'Each day should have a clear focusTopic and 2-3 concrete, practical tasks.',
        '',
        `Target Role: ${params.jobTitle}`,
        `Candidate Current Skills: ${params.currentSkills.join(', ') || 'General professional fundamentals'}`,
        `Missing Skills to Learn: ${params.missingSkills.join(', ') || 'Role-specific core competencies and practical execution'}`,
      ].join('\n'),
    });

    return object;
  } catch (err) {
    console.warn('AI roadmap unavailable; using deterministic 7-day plan generator:', err);
    return generateSkillRoadmapFallback(params);
  }
}
