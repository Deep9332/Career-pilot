export interface NormalizedJob {
  externalId: string;
  source: string;
  title: string;
  company: string;
  location: string;
  workMode: string | null;
  description: string;
  requiredSkills: string[];
  salaryText: string | null;
  applyUrl: string;
  postedAt: Date | null;
}

export interface JobSourceAdapter {
  readonly providerName: string;
  fetchJobs(query?: string): Promise<NormalizedJob[]>;
}

/** Strips HTML tags and normalizes whitespace from job descriptions. */
export function stripHtml(input: string): string {
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parses external date strings safely, returning null when missing or invalid. */
export function parseSafeDate(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
