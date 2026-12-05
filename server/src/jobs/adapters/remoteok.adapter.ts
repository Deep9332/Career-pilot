import { parseSafeDate, stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface RemoteOkJobRaw {
  id?: string | number;
  slug?: string;
  epoch?: number;
  date?: string;
  company?: string;
  position?: string;
  tags?: string[];
  location?: string;
  salary_min?: number;
  salary_max?: number;
  description?: string;
  url?: string;
  apply_url?: string;
}

export class RemoteOkJobAdapter implements JobSourceAdapter {
  readonly providerName = 'remoteok';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch('https://remoteok.com/api', {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'CareerPilot/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`RemoteOK API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as RemoteOkJobRaw[];
      if (!Array.isArray(payload)) return [];

      // RemoteOK returns metadata as the first element, followed by real job listings.
      const items = payload.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          item.id &&
          item.position &&
          item.company &&
          (item.apply_url || item.url)
      );

      const q = query?.trim().toLowerCase();
      const filtered = q
        ? items.filter((job) => {
            const hay = `${job.position} ${job.company} ${(job.tags || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
          })
        : items;

      const selected = (filtered.length > 0 ? filtered : items).slice(0, 60);

      return selected.map((job) => {
        const salaryText =
          job.salary_min || job.salary_max
            ? `$${(job.salary_min ?? 0).toLocaleString()} - $${(job.salary_max ?? 0).toLocaleString()}`
            : null;

        return {
          externalId: String(job.id),
          source: this.providerName,
          title: job.position!.trim(),
          company: job.company!.trim(),
          location: job.location?.trim() || 'Remote',
          workMode: 'Remote',
          description: stripHtml(job.description || job.position!),
          requiredSkills: Array.isArray(job.tags)
            ? job.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 15)
            : [],
          salaryText,
          applyUrl: String(job.apply_url || job.url),
          postedAt: parseSafeDate(job.date),
        };
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
