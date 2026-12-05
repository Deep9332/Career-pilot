import { parseSafeDate, stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface HimalayasJobRaw {
  title?: string;
  excerpt?: string;
  companyName?: string;
  employmentType?: string;
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string | null;
  locationRestrictions?: string[];
  categories?: string[];
  description?: string;
  pubDate?: number | string;
  applicationLink?: string;
  guid?: string;
}

interface HimalayasResponse {
  jobs?: HimalayasJobRaw[];
}

export class HimalayasJobAdapter implements JobSourceAdapter {
  readonly providerName = 'himalayas';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const pages = await Promise.allSettled([
        fetch('https://himalayas.app/jobs/api?limit=20&offset=0', {
          signal: controller.signal,
          headers: { Accept: 'application/json', 'User-Agent': 'CareerPilot/1.0' },
        }),
        fetch('https://himalayas.app/jobs/api?limit=20&offset=20', {
          signal: controller.signal,
          headers: { Accept: 'application/json', 'User-Agent': 'CareerPilot/1.0' },
        }),
      ]);

      const rawItems: HimalayasJobRaw[] = [];
      for (const p of pages) {
        if (p.status === 'fulfilled' && p.value.ok) {
          const payload = (await p.value.json()) as HimalayasResponse;
          if (Array.isArray(payload.jobs)) {
            rawItems.push(...payload.jobs);
          }
        }
      }

      if (rawItems.length === 0) {
        throw new Error('Himalayas API returned no job listings');
      }

      const valid = rawItems.filter(
        (job) => job.title && job.companyName && (job.applicationLink || job.guid)
      );

      const q = query?.trim().toLowerCase();
      const filtered = q
        ? valid.filter((job) => {
            const hay = `${job.title} ${job.companyName} ${(job.categories || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
          })
        : valid;

      const selected = filtered.length > 0 ? filtered : valid;

      return selected.map((job) => {
        const applyUrl = String(job.applicationLink || job.guid);
        const externalId = String(job.guid || applyUrl).replace(/^https?:\/\//, '').slice(0, 120);
        const minSal = job.minSalary ? Number(job.minSalary) : 0;
        const maxSal = job.maxSalary ? Number(job.maxSalary) : 0;
        const cur = job.currency || 'USD';
        const salaryText =
          minSal || maxSal
            ? `${cur} ${minSal ? minSal.toLocaleString() : ''}${minSal && maxSal ? ' - ' : ''}${maxSal ? maxSal.toLocaleString() : ''}`.trim()
            : null;

        const location =
          Array.isArray(job.locationRestrictions) && job.locationRestrictions.length > 0
            ? job.locationRestrictions.slice(0, 2).join(', ')
            : 'Remote Worldwide';

        const skills = Array.isArray(job.categories)
          ? job.categories
              .map((c) => c.replace(/-/g, ' ').trim())
              .filter(Boolean)
              .slice(0, 8)
          : [];

        return {
          externalId,
          source: this.providerName,
          title: job.title!.trim(),
          company: job.companyName!.trim(),
          location,
          workMode: job.employmentType?.trim() || 'Remote',
          description: stripHtml(job.description || job.excerpt || job.title!),
          requiredSkills: skills,
          salaryText,
          applyUrl,
          postedAt: parseSafeDate(job.pubDate),
        };
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
