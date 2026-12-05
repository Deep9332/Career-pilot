import { parseSafeDate, stripHtml, type JobSourceAdapter, type NormalizedJob } from './types.js';

interface JobicyJobRaw {
  id: number | string;
  url?: string;
  jobTitle?: string;
  companyName?: string;
  jobIndustry?: string[];
  jobType?: string[];
  jobGeo?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  annualSalaryMin?: string | number;
  annualSalaryMax?: string | number;
  salaryCurrency?: string;
}

interface JobicyResponse {
  jobs?: JobicyJobRaw[];
}

export class JobicyJobAdapter implements JobSourceAdapter {
  readonly providerName = 'jobicy';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch('https://jobicy.com/api/v2/remote-jobs?count=50', {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'CareerPilot/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`Jobicy API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as JobicyResponse;
      const items = Array.isArray(payload.jobs) ? payload.jobs : [];
      const valid = items.filter((job) => job.id && job.jobTitle && job.companyName && job.url);

      const q = query?.trim().toLowerCase();
      const filtered = q
        ? valid.filter((job) => {
            const hay = `${job.jobTitle} ${job.companyName} ${(job.jobIndustry || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
          })
        : valid;

      const selected = (filtered.length > 0 ? filtered : valid).slice(0, 50);

      return selected.map((job) => {
        const minSal = job.annualSalaryMin ? Number(job.annualSalaryMin) : 0;
        const maxSal = job.annualSalaryMax ? Number(job.annualSalaryMax) : 0;
        const currency = job.salaryCurrency || 'USD';
        const salaryText =
          minSal || maxSal
            ? `${currency} ${minSal ? minSal.toLocaleString() : ''}${minSal && maxSal ? ' - ' : ''}${maxSal ? maxSal.toLocaleString() : ''}`.trim()
            : null;

        const tags = [
          ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []),
          ...(Array.isArray(job.jobType) ? job.jobType : []),
        ]
          .map((t) => String(t).replace(/&amp;/g, '&').trim())
          .filter(Boolean)
          .slice(0, 10);

        return {
          externalId: String(job.id),
          source: this.providerName,
          title: job.jobTitle!.replace(/&amp;/g, '&').trim(),
          company: job.companyName!.replace(/&amp;/g, '&').trim(),
          location: job.jobGeo?.trim() || 'Remote',
          workMode: 'Remote',
          description: stripHtml(job.jobDescription || job.jobExcerpt || job.jobTitle!),
          requiredSkills: tags,
          salaryText,
          applyUrl: job.url!,
          postedAt: parseSafeDate(job.pubDate),
        };
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
