import { parseSafeDate, stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface ArbeitnowJobRaw {
  slug?: string;
  company_name?: string;
  title?: string;
  description?: string;
  remote?: boolean;
  url?: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
  created_at?: number | string;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJobRaw[];
}

export class ArbeitnowJobAdapter implements JobSourceAdapter {
  readonly providerName = 'arbeitnow';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch('https://www.arbeitnow.com/api/job-board-api', {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'CareerPilot/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`Arbeitnow API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as ArbeitnowResponse;
      const raw = Array.isArray(payload.data) ? payload.data : [];

      // Keep clean English listings (skip German gender-suffix / German-only roles)
      const englishJobs = raw.filter((job) => {
        if (!job.slug || !job.title || !job.company_name || !job.url) return false;
        if (/\(m\/w\/d\)|\(w\/m\/d\)|\(f\/m\/d\)|\(m\/w\/x\)/i.test(job.title)) return false;
        return /\b(and|with|for|the|engineer|developer|manager|analyst|designer|marketing|sales|support|specialist|lead|coordinator)\b/i.test(
          `${job.title} ${job.description || ''}`
        );
      });

      const q = query?.trim().toLowerCase();
      const filtered = q
        ? englishJobs.filter((job) => {
            const hay = `${job.title} ${job.company_name} ${(job.tags || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
          })
        : englishJobs;

      const selected = (filtered.length > 0 ? filtered : englishJobs).slice(0, 75);

      return selected.map((job) => ({
        externalId: String(job.slug).slice(0, 120),
        source: this.providerName,
        title: job.title!.trim(),
        company: job.company_name!.trim(),
        location: job.location?.trim() || (job.remote ? 'Remote' : 'Europe / Remote'),
        workMode: job.remote ? 'Remote' : job.job_types?.[0] || 'On-site / Hybrid',
        description: stripHtml(job.description || job.title!),
        requiredSkills: Array.isArray(job.tags)
          ? job.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
          : [],
        salaryText: null,
        applyUrl: job.url!,
        postedAt: parseSafeDate(job.created_at),
      }));
    } finally {
      clearTimeout(timeout);
    }
  }
}
