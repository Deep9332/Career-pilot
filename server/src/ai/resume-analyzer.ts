import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const resumeAnalysisSchema = z.object({
  extractedSkills: z
    .array(z.string().trim().min(1))
    .describe('Distinct technical, tool, and domain skills explicitly present in the resume'),
  strengths: z
    .array(z.string().trim().min(1))
    .describe('3 to 6 concrete strengths observed in the resume'),
  missingInfo: z
    .array(z.string().trim().min(1))
    .describe('Important missing details such as quantifiable impact metrics, GitHub/portfolio links, or summary'),
  suggestions: z
    .array(z.string().trim().min(1))
    .describe('Actionable, specific improvements tailored to the candidate and target role'),
  suggestedHeadline: z
    .string()
    .trim()
    .max(160)
    .optional()
    .describe('Concise professional headline inferred from the resume (e.g., Full Stack Developer | React & Node.js)'),
  location: z
    .string()
    .trim()
    .max(120)
    .optional()
    .describe('City/country location if explicitly mentioned in the resume'),
  experienceYears: z
    .number()
    .int()
    .min(0)
    .max(50)
    .optional()
    .describe('Estimated total years of professional/internship experience from the resume (0 for freshers)'),
  experienceSummary: z
    .string()
    .trim()
    .max(1200)
    .optional()
    .describe('2-3 sentence summary of candidate background and core achievements from the resume'),
  suggestedRoles: z
    .array(z.string().trim().min(1).max(80))
    .max(5)
    .optional()
    .describe('2 to 4 job role titles that fit this candidate best'),
  education: z
    .array(
      z.object({
        degree: z.string().trim().min(1).max(120),
        institution: z.string().trim().min(1).max(160),
        year: z.string().trim().min(1).max(20),
      })
    )
    .max(5)
    .optional()
    .describe('Formal education entries explicitly listed in the resume'),
});

export type ResumeAnalysisResult = z.infer<typeof resumeAnalysisSchema>;

const KNOWN_SKILLS = [
  'JavaScript', 'TypeScript', 'React', 'Next.js', 'Vue.js', 'Angular', 'Redux',
  'HTML', 'CSS', 'Tailwind CSS', 'Bootstrap', 'Sass',
  'Node.js', 'Express.js', 'NestJS', 'GraphQL', 'REST API',
  'Python', 'Django', 'Flask', 'FastAPI',
  'Java', 'Spring Boot', 'C++', 'C#', '.NET', 'Go', 'Rust', 'PHP', 'Laravel', 'Ruby',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Prisma', 'Firebase', 'Supabase',
  'Docker', 'Kubernetes', 'AWS', 'Azure', 'Google Cloud', 'Linux', 'Git', 'GitHub', 'CI/CD',
  'Machine Learning', 'Deep Learning', 'Data Science', 'NLP', 'TensorFlow', 'PyTorch', 'Pandas', 'NumPy',
  'Power BI', 'Tableau', 'Excel', 'Figma', 'UI/UX', 'Adobe XD',
  'Project Management', 'Agile', 'Scrum', 'Jira', 'Digital Marketing', 'SEO', 'Content Writing',
  'Sales', 'CRM', 'Accounting', 'Financial Analysis', 'Human Resources', 'Recruitment',
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dedupeStrings(items: string[], max = 40): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out.slice(0, max);
}

/** Deterministic fallback extractor when AI providers are unavailable or rate-limited. */
export function analyzeResumeFallback(resumeText: string): ResumeAnalysisResult {
  const normalized = resumeText || '';
  const extractedSkills: string[] = [];

  for (const skill of KNOWN_SKILLS) {
    const pattern =
      skill.length <= 3 || skill.includes('+') || skill.includes('#') || skill.includes('.')
        ? new RegExp(`(^|[^a-z0-9])${escapeRegex(skill)}($|[^a-z0-9])`, 'i')
        : new RegExp(`\\b${escapeRegex(skill)}\\b`, 'i');
    if (pattern.test(normalized)) {
      extractedSkills.push(skill);
    }
  }

  const expMatch = normalized.match(/(\d+)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i);
  const experienceYears = expMatch ? Math.min(50, Number(expMatch[1])) : 0;

  const hasMetrics = /\d+%|\$\d+|\d+\+/.test(normalized);
  const hasLinks = /(github\.com|linkedin\.com|portfolio|vercel\.app)/i.test(normalized);

  const strengths: string[] = [];
  if (extractedSkills.length > 0) {
    strengths.push(`Identified ${extractedSkills.length} relevant skills including ${extractedSkills.slice(0, 5).join(', ')}.`);
  } else {
    strengths.push('Resume text extracted cleanly and ready for job applications.');
  }
  if (hasMetrics) strengths.push('Includes quantifiable numbers or impact figures.');
  if (hasLinks) strengths.push('Includes external profile or project links (GitHub/LinkedIn/Portfolio).');

  const missingInfo: string[] = [];
  if (!hasMetrics) missingInfo.push('Add measurable impact metrics (e.g., improved speed by 30%, handled 500+ requests).');
  if (!hasLinks) missingInfo.push('Include clickable GitHub, LinkedIn, or portfolio URLs.');

  const suggestions: string[] = [
    'Tailor your headline and top 5 skills to match the job titles you are applying for.',
    'Use action verbs (Built, Automated, Optimized, Led) at the start of bullet points.',
  ];

  const topSkills = extractedSkills.slice(0, 3);
  const suggestedHeadline =
    topSkills.length > 0 ? `Aspiring ${topSkills.join(' · ')} Specialist` : undefined;

  const suggestedRoles: string[] = [];
  const lowerSkills = new Set(extractedSkills.map((s) => s.toLowerCase()));
  if (lowerSkills.has('react') || lowerSkills.has('next.js') || lowerSkills.has('angular')) {
    suggestedRoles.push('Frontend Developer');
  }
  if (lowerSkills.has('node.js') || lowerSkills.has('express.js') || lowerSkills.has('django') || lowerSkills.has('spring boot')) {
    suggestedRoles.push('Backend Developer');
  }
  if ((lowerSkills.has('react') || lowerSkills.has('javascript')) && (lowerSkills.has('node.js') || lowerSkills.has('sql') || lowerSkills.has('mongodb'))) {
    suggestedRoles.push('Full Stack Developer');
  }
  if (lowerSkills.has('python') && (lowerSkills.has('machine learning') || lowerSkills.has('data science') || lowerSkills.has('sql'))) {
    suggestedRoles.push('Data Analyst / ML Engineer');
  }
  if (suggestedRoles.length === 0 && topSkills.length > 0) {
    suggestedRoles.push('Software Engineer');
  }

  return {
    extractedSkills: dedupeStrings(extractedSkills, 40),
    strengths,
    missingInfo,
    suggestions,
    suggestedHeadline,
    experienceYears,
    suggestedRoles,
  };
}

/** Runs structured AI resume analysis via Vercel AI SDK and returns validated fields + profile hints. */
export async function analyzeResumeWithAI(params: {
  resumeText: string;
  preferredRoles: string[];
  targetRole?: string;
}): Promise<ResumeAnalysisResult> {
  const model = getAiModel();
  const roleContext = params.targetRole
    ? `Target role requested by candidate: ${params.targetRole}.`
    : params.preferredRoles.length > 0
      ? `Candidate preferred roles: ${params.preferredRoles.join(', ')}.`
      : 'No specific target role specified; provide general career guidance tailored to the candidate’s domain and background.';

  const { object } = await generateObject({
    model,
    schema: resumeAnalysisSchema,
    prompt: [
      'You are an experienced career coach reviewing a candidate resume across any industry (tech, business, finance, marketing, sales, HR, design, operations, healthcare, education, etc.).',
      'Analyze ONLY the resume text provided below. Do not invent experience, education, or skills that are not present.',
      'Also extract structured profile fields (suggestedHeadline, location, experienceYears, experienceSummary, suggestedRoles, education) only when grounded in the resume text.',
      roleContext,
      '',
      'Resume text:',
      params.resumeText.slice(0, 14000),
    ].join('\n'),
  });

  return {
    ...object,
    extractedSkills: dedupeStrings(object.extractedSkills, 40),
    suggestedRoles: object.suggestedRoles ? dedupeStrings(object.suggestedRoles, 5) : undefined,
  };
}
