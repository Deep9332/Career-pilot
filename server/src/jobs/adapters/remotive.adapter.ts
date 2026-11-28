import { stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface RemotiveJobRaw {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category?: string;
  tags?: string[];
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

interface RemotiveResponse {
  jobs?: RemotiveJobRaw[];
}

export class RemotiveJobAdapter implements JobSourceAdapter {
  readonly providerName = 'remotive';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const url = new URL('https://remotive.com/api/remote-jobs');
    url.searchParams.set('limit', query?.trim() ? '50' : '100');
    if (query?.trim()) {
      url.searchParams.set('search', query.trim());
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`Remotive API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as RemotiveResponse;
      const items = Array.isArray(payload.jobs) ? payload.jobs : [];

      return items
        .filter((job) => job.id && job.title && job.company_name && job.url)
        .map((job) => ({
          externalId: String(job.id),
          source: this.providerName,
          title: job.title.trim(),
          company: job.company_name.trim(),
          location: job.candidate_required_location?.trim() || 'Remote',
          workMode: 'Remote',
          description: stripHtml(job.description || job.title),
          requiredSkills: Array.isArray(job.tags)
            ? job.tags.map((t) => t.trim()).filter(Boolean).slice(0, 15)
            : [],
          salaryText: job.salary?.trim() || null,
          applyUrl: job.url,
          postedAt: job.publication_date ? new Date(job.publication_date) : null,
        }));
    } finally {
      clearTimeout(timeout);
    }
  }
}
