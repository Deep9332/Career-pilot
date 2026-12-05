import { parseSafeDate, stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface WorkingNomadsJobRaw {
  url?: string;
  title?: string;
  description?: string;
  company_name?: string;
  category_name?: string;
  tags?: string;
  location?: string;
  pub_date?: string;
}

export class WorkingNomadsJobAdapter implements JobSourceAdapter {
  readonly providerName = 'workingnomads';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch('https://www.workingnomads.com/api/exposed_jobs/', {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'CareerPilot/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`WorkingNomads API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as WorkingNomadsJobRaw[];
      const items = Array.isArray(payload)
        ? payload.filter((j) => j.url && j.title && j.company_name)
        : [];

      const q = query?.trim().toLowerCase();
      const filtered = q
        ? items.filter((job) => {
            const hay = `${job.title} ${job.company_name} ${job.tags || ''} ${job.category_name || ''}`.toLowerCase();
            return hay.includes(q);
          })
        : items;

      const selected = (filtered.length > 0 ? filtered : items).slice(0, 40);

      return selected.map((job) => {
        const tagList = [
          ...(job.category_name ? [job.category_name] : []),
          ...(job.tags ? job.tags.split(',') : []),
        ]
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10);

        return {
          externalId: job.url!.replace(/^https?:\/\//, '').slice(0, 120),
          source: this.providerName,
          title: job.title!.trim(),
          company: job.company_name!.trim(),
          location: job.location?.trim() || 'Remote',
          workMode: 'Remote',
          description: stripHtml(job.description || job.title!),
          requiredSkills: tagList,
          salaryText: null,
          applyUrl: job.url!,
          postedAt: parseSafeDate(job.pub_date),
        };
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
