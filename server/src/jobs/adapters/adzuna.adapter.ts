import { env } from '../../config/env.js';
import { AppError } from '../../middleware/error.js';
import { stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface AdzunaJobRaw {
  id: string;
  title: string;
  description?: string;
  redirect_url: string;
  created?: string;
  salary_min?: number;
  salary_max?: number;
  contract_time?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
}

interface AdzunaResponse {
  results?: AdzunaJobRaw[];
}

export class AdzunaJobAdapter implements JobSourceAdapter {
  readonly providerName = 'adzuna';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    if (!env.JOB_API_APP_ID || !env.JOB_API_KEY) {
      throw new AppError(
        503,
        'JOB_API_NOT_CONFIGURED',
        'JOB_API_APP_ID and JOB_API_KEY are required when JOB_API_PROVIDER=adzuna'
      );
    }

    const country = encodeURIComponent(env.JOB_API_COUNTRY || 'in');
    const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/1`);
    url.searchParams.set('app_id', env.JOB_API_APP_ID);
    url.searchParams.set('app_key', env.JOB_API_KEY);
    url.searchParams.set('results_per_page', '25');
    if (query?.trim()) {
      url.searchParams.set('what', query.trim());
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`Adzuna API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as AdzunaResponse;
      const items = Array.isArray(payload.results) ? payload.results : [];

      return items
        .filter((job) => job.id && job.title && job.redirect_url)
        .map((job) => {
          const salaryText =
            job.salary_min || job.salary_max
              ? `${job.salary_min ?? ''} - ${job.salary_max ?? ''}`.trim()
              : null;

          return {
            externalId: String(job.id),
            source: this.providerName,
            title: job.title.trim(),
            company: job.company?.display_name?.trim() || 'Company',
            location: job.location?.display_name?.trim() || country.toUpperCase(),
            workMode: job.contract_time ? job.contract_time.replace('_', ' ') : null,
            description: stripHtml(job.description || job.title),
            requiredSkills: [],
            salaryText,
            applyUrl: job.redirect_url,
            postedAt: job.created ? new Date(job.created) : null,
          };
        });
    } finally {
      clearTimeout(timeout);
    }
  }
}
