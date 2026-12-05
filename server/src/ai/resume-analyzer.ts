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
  'Sales', 'CRM', 'Accounting', 'Financial Analysis', 'Tally', 'GST', 'Human Resources', 'Recruitment',
];

const KNOWN_CITIES = [
  'Bengaluru', 'Bangalore', 'Mumbai', 'Pune', 'New Delhi', 'Delhi', 'Gurugram', 'Gurgaon',
  'Noida', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad', 'Surat', 'Vadodara', 'Rajkot',
  'Gandhinagar', 'Jaipur', 'Indore', 'Kochi', 'Chandigarh', 'Lucknow', 'Bhopal', 'Nagpur',
  'Coimbatore', 'Visakhapatnam', 'Patna', 'Bhubaneswar', 'Thane', 'Navi Mumbai',
  'San Francisco', 'New York', 'Seattle', 'Austin', 'London', 'Berlin', 'Toronto', 'Singapore', 'Dubai',
];

const DEGREE_REGEX =
  /\b(B\.?\s?Tech|B\.?\s?E\.?|M\.?\s?Tech|M\.?\s?E\.?|B\.?\s?C\.?\s?A\.?|M\.?\s?C\.?\s?A\.?|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?Com|M\.?\s?Com|B\.?\s?B\.?\s?A\.?|M\.?\s?B\.?\s?A\.?|B\.?\s?A\.?|M\.?\s?A\.?|Ph\.?\s?D\.?|Diploma|Bachelor(?:'s)?(?:\s+of\s+[A-Za-z &]+)?|Master(?:'s)?(?:\s+of\s+[A-Za-z &]+)?|Higher Secondary|HSC|12th)\b/i;

const INSTITUTION_REGEX =
  /\b(University|Institute|College|School|Academy|Polytechnic|IIT|NIT|IIIT|BITS|VIT|SRM|GTU|VTU|Mumbai University|Delhi University|Anna University|Savitribai Phule)\b/i;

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

function extractLocationFromText(resumeText: string): string | undefined {
  const explicitMatch = resumeText.match(
    /(?:location|address|city|based in|residing in)\s*[:\-]\s*([A-Za-z][A-Za-z\s,.-]{2,55})/i
  );
  if (explicitMatch?.[1]) {
    const cleaned = explicitMatch[1].split(/[\n|•]/)[0]?.trim();
    if (cleaned && cleaned.length >= 2) {
      return cleaned.slice(0, 120);
    }
  }

  const headerLines = resumeText.split(/\r?\n/).slice(0, 25).join(' \n ');
  for (const city of KNOWN_CITIES) {
    const cityPattern = new RegExp(`\\b${escapeRegex(city)}(?:\\s*,\\s*(?:India|[A-Z]{2}|[A-Za-z]+))?`, 'i');
    const hit = headerLines.match(cityPattern) || resumeText.match(cityPattern);
    if (hit?.[0]) {
      const value = hit[0].trim();
      if (!value.includes(',') && /^(Bengaluru|Bangalore|Mumbai|Pune|New Delhi|Delhi|Gurugram|Gurgaon|Noida|Hyderabad|Chennai|Kolkata|Ahmedabad|Surat|Vadodara|Rajkot|Gandhinagar|Jaipur|Indore|Kochi|Chandigarh|Lucknow|Bhopal|Nagpur|Coimbatore)$/i.test(value)) {
        return `${value}, India`;
      }
      return value.slice(0, 120);
    }
  }

  if (/\bindia\b/i.test(headerLines)) {
    return 'India';
  }
  return undefined;
}

function extractEducationFromText(
  resumeText: string
): Array<{ degree: string; institution: string; year: string }> {
  const lines = resumeText
    .split(/\r?\n/)
    .map((l) => l.replace(/[•|]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Locate EDUCATION section first if present
  const eduStartIdx = lines.findIndex((l) =>
    /^(education|academic background|academic qualifications?|qualifications?)\b/i.test(l)
  );
  const sectionStopRegex =
    /^(experience|work experience|projects?|skills|technical skills|certifications?|achievements?|languages?|summary|objective)\b/i;

  const candidateLines: string[] = [];
  if (eduStartIdx >= 0) {
    for (let i = eduStartIdx + 1; i < Math.min(lines.length, eduStartIdx + 20); i++) {
      if (sectionStopRegex.test(lines[i]!)) break;
      candidateLines.push(lines[i]!);
    }
  }

  // Fallback to scanning all lines if Education section heading wasn't clean
  const scanLines = candidateLines.length > 0 ? candidateLines : lines;
  const results: Array<{ degree: string; institution: string; year: string }> = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < scanLines.length; i++) {
    const line = scanLines[i]!;
    const degreeMatch = line.match(DEGREE_REGEX);
    if (!degreeMatch) continue;

    const nextLine = scanLines[i + 1] || '';
    const prevLine = scanLines[i - 1] || '';
    const combinedContext = `${line} ${nextLine}`;

    // Extract readable degree phrase
    let degree = line.split(/\s[-–—]\s|,|\|/)[0]?.trim() || degreeMatch[0];
    if (degree.length > 100 || INSTITUTION_REGEX.test(degree)) {
      const phrase = line.match(
        /(?:B\.?\s?Tech|B\.?\s?E\.?|M\.?\s?Tech|M\.?\s?E\.?|B\.?\s?C\.?\s?A\.?|M\.?\s?C\.?\s?A\.?|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?Com|M\.?\s?Com|B\.?\s?B\.?\s?A\.?|M\.?\s?B\.?\s?A\.?|B\.?\s?A\.?|M\.?\s?A\.?|Ph\.?\s?D\.?|Diploma|Bachelor(?:'s)?(?:\s+of\s+[A-Za-z &]+)?|Master(?:'s)?(?:\s+of\s+[A-Za-z &]+)?|Higher Secondary|HSC|12th)(?:\s+(?:in|of|-)?\s*[A-Za-z &/+().]{2,45})?/i
      );
      degree = (phrase?.[0] || degreeMatch[0]).trim();
    }

    // Extract institution from same line or adjacent line
    let institution = '';
    if (INSTITUTION_REGEX.test(line)) {
      const parts = line
        .replace(degree, '')
        .split(/[-–—,|]/)
        .map((p) => p.trim())
        .filter((p) => p.length > 2 && !/^(19|20)\d{2}/.test(p));
      institution = parts.find((p) => INSTITUTION_REGEX.test(p)) || parts[0] || '';
    }
    if (!institution && nextLine && !DEGREE_REGEX.test(nextLine)) {
      const candidateInst = nextLine.split(/[-–—,|]/).find((p) => INSTITUTION_REGEX.test(p)) || nextLine;
      institution = candidateInst.replace(/\b(19|20)\d{2}(?:\s*[-–]\s*(?:(?:19|20)\d{2}|present))?/gi, '').trim();
    }
    if (!institution && prevLine && INSTITUTION_REGEX.test(prevLine) && !DEGREE_REGEX.test(prevLine)) {
      institution = prevLine.replace(/\b(19|20)\d{2}(?:\s*[-–]\s*(?:(?:19|20)\d{2}|present))?/gi, '').trim();
    }
    if (!institution) {
      institution = 'University / Institute';
    }

    const yearMatch =
      combinedContext.match(/(?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2}|Present|Ongoing)/i) ||
      combinedContext.match(/\b(20[0-3]\d|199\d)\b/);
    const year = (yearMatch?.[0] || 'Completed').trim().slice(0, 20);

    const key = `${degree.toLowerCase()}::${institution.toLowerCase()}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      results.push({
        degree: degree.slice(0, 120),
        institution: institution.slice(0, 160),
        year,
      });
    }
    if (results.length >= 4) break;
  }

  return results;
}

function extractSummaryFromText(
  resumeText: string,
  extractedSkills: string[],
  education: Array<{ degree: string; institution: string; year: string }>,
  experienceYears: number
): string | undefined {
  const lines = resumeText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const summaryIdx = lines.findIndex((l) =>
    /^(summary|professional summary|career summary|profile|career objective|objective|about me)\b[:\-]?$/i.test(
      l
    )
  );
  const nextSectionRegex =
    /^(experience|work experience|education|skills|technical skills|projects?|certifications?)\b/i;

  if (summaryIdx >= 0) {
    const collected: string[] = [];
    for (let i = summaryIdx + 1; i < Math.min(lines.length, summaryIdx + 8); i++) {
      if (nextSectionRegex.test(lines[i]!)) break;
      collected.push(lines[i]!);
    }
    const text = collected.join(' ').replace(/\s+/g, ' ').trim();
    if (text.length >= 25) {
      return text.slice(0, 1000);
    }
  }

  const inlineMatch = resumeText.match(
    /(?:summary|objective|about me)\s*[:\-]\s*([^\n]{25,450})/i
  );
  if (inlineMatch?.[1]) {
    return inlineMatch[1].trim();
  }

  if (extractedSkills.length > 0 || education.length > 0) {
    const parts: string[] = [];
    if (experienceYears > 0) {
      parts.push(`Candidate with ${experienceYears}+ year(s) of experience`);
    } else {
      parts.push('Motivated candidate');
    }
    if (education[0]) {
      parts.push(`holding ${education[0].degree} (${education[0].institution})`);
    }
    if (extractedSkills.length > 0) {
      parts.push(`with hands-on skills in ${extractedSkills.slice(0, 6).join(', ')}.`);
    } else {
      parts.push('ready to contribute to full-time roles and real-world projects.');
    }
    return parts.join(' ').slice(0, 1000);
  }

  return undefined;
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

  const education = extractEducationFromText(normalized);
  const location = extractLocationFromText(normalized);
  const experienceSummary = extractSummaryFromText(
    normalized,
    extractedSkills,
    education,
    experienceYears
  );

  const hasMetrics = /\d+%|\$\d+|\d+\+/.test(normalized);
  const hasLinks = /(github\.com|linkedin\.com|portfolio|vercel\.app)/i.test(normalized);

  const strengths: string[] = [];
  if (extractedSkills.length > 0) {
    strengths.push(
      `Identified ${extractedSkills.length} relevant skills including ${extractedSkills.slice(0, 5).join(', ')}.`
    );
  } else {
    strengths.push('Resume text extracted cleanly and ready for job applications.');
  }
  if (education.length > 0) {
    strengths.push(`Detected academic background: ${education[0]!.degree} (${education[0]!.institution}).`);
  }
  if (hasMetrics) strengths.push('Includes quantifiable numbers or impact figures.');
  if (hasLinks) strengths.push('Includes external profile or project links (GitHub/LinkedIn/Portfolio).');

  const missingInfo: string[] = [];
  if (!hasMetrics) {
    missingInfo.push('Add measurable impact metrics (e.g., improved speed by 30%, handled 500+ requests).');
  }
  if (!hasLinks) missingInfo.push('Include clickable GitHub, LinkedIn, or portfolio URLs.');

  const suggestions: string[] = [
    'Tailor your headline and top 5 skills to match the job titles you are applying for.',
    'Use action verbs (Built, Automated, Optimized, Led) at the start of bullet points.',
  ];

  const topSkills = extractedSkills.slice(0, 3);
  const suggestedRoles: string[] = [];
  const lowerSkills = new Set(extractedSkills.map((s) => s.toLowerCase()));

  if ((lowerSkills.has('react') || lowerSkills.has('javascript')) && (lowerSkills.has('node.js') || lowerSkills.has('sql') || lowerSkills.has('mongodb'))) {
    suggestedRoles.push('Full Stack Developer');
  }
  if (lowerSkills.has('react') || lowerSkills.has('next.js') || lowerSkills.has('angular') || lowerSkills.has('vue.js')) {
    suggestedRoles.push('Frontend Developer');
  }
  if (lowerSkills.has('node.js') || lowerSkills.has('express.js') || lowerSkills.has('django') || lowerSkills.has('spring boot') || lowerSkills.has('fastapi')) {
    suggestedRoles.push('Backend Developer');
  }
  if (lowerSkills.has('python') && (lowerSkills.has('machine learning') || lowerSkills.has('data science') || lowerSkills.has('sql') || lowerSkills.has('power bi') || lowerSkills.has('tableau'))) {
    suggestedRoles.push('Data Analyst / ML Engineer');
  }
  if (lowerSkills.has('accounting') || lowerSkills.has('financial analysis') || lowerSkills.has('tally') || lowerSkills.has('gst')) {
    suggestedRoles.push('Accounts & Finance Executive');
  }
  if (lowerSkills.has('digital marketing') || lowerSkills.has('seo') || lowerSkills.has('content writing')) {
    suggestedRoles.push('Digital Marketing Specialist');
  }
  if (lowerSkills.has('human resources') || lowerSkills.has('recruitment')) {
    suggestedRoles.push('HR / Talent Executive');
  }
  if (lowerSkills.has('figma') || lowerSkills.has('ui/ux')) {
    suggestedRoles.push('UI/UX Designer');
  }
  if (suggestedRoles.length === 0 && topSkills.length > 0) {
    suggestedRoles.push('Software Engineer');
  }

  const suggestedHeadline =
    suggestedRoles.length > 0 && topSkills.length > 0
      ? `${suggestedRoles[0]} | ${topSkills.join(' · ')}`
      : topSkills.length > 0
        ? `Aspiring ${topSkills.join(' · ')} Specialist`
        : education[0]
          ? `${education[0].degree} Graduate`
          : undefined;

  return {
    extractedSkills: dedupeStrings(extractedSkills, 40),
    strengths,
    missingInfo,
    suggestions,
    suggestedHeadline,
    location,
    experienceYears,
    experienceSummary,
    suggestedRoles: dedupeStrings(suggestedRoles, 5),
    education,
  };
}

/** Runs structured AI resume analysis via Vercel AI SDK and returns validated fields + profile hints. */
export async function analyzeResumeWithAI(params: {
  resumeText: string;
  preferredRoles: string[];
  targetRole?: string;
}): Promise<ResumeAnalysisResult> {
  const model = getAiModel();
  const fallback = analyzeResumeFallback(params.resumeText);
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
      'Also extract structured profile fields (suggestedHeadline, location, experienceYears, experienceSummary, suggestedRoles, education) whenever grounded in the resume text.',
      roleContext,
      '',
      'Resume text:',
      params.resumeText.slice(0, 14000),
    ].join('\n'),
  });

  return {
    ...object,
    extractedSkills: dedupeStrings([...object.extractedSkills, ...fallback.extractedSkills], 40),
    suggestedHeadline: object.suggestedHeadline || fallback.suggestedHeadline,
    location: object.location || fallback.location,
    experienceYears: object.experienceYears ?? fallback.experienceYears,
    experienceSummary: object.experienceSummary || fallback.experienceSummary,
    suggestedRoles:
      object.suggestedRoles && object.suggestedRoles.length > 0
        ? dedupeStrings(object.suggestedRoles, 5)
        : fallback.suggestedRoles,
    education:
      object.education && object.education.length > 0 ? object.education : fallback.education,
  };
}
