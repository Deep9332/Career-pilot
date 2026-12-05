import { env } from '../../config/env.js';
import { AdzunaJobAdapter } from './adzuna.adapter.js';
import { ArbeitnowJobAdapter } from './arbeitnow.adapter.js';
import { HimalayasJobAdapter } from './himalayas.adapter.js';
import { JobicyJobAdapter } from './jobicy.adapter.js';
import { RemoteOkJobAdapter } from './remoteok.adapter.js';
import { RemotiveJobAdapter } from './remotive.adapter.js';
import { WorkingNomadsJobAdapter } from './workingnomads.adapter.js';
import type { JobSourceAdapter, NormalizedJob } from './types.js';

export class AllLiveJobsAdapter implements JobSourceAdapter {
  readonly providerName = 'live-feeds';

  async fetchJobs(query?: string): Promise<NormalizedJob[]> {
    const adapters: JobSourceAdapter[] = [
      new RemotiveJobAdapter(),
      new RemoteOkJobAdapter(),
      new JobicyJobAdapter(),
      new HimalayasJobAdapter(),
      new WorkingNomadsJobAdapter(),
      new ArbeitnowJobAdapter(),
    ];

    const settled = await Promise.allSettled(adapters.map((a) => a.fetchJobs(query)));
    const combined: NormalizedJob[] = [];
    const errors: string[] = [];

    for (let i = 0; i < settled.length; i++) {
      const outcome = settled[i];
      if (outcome.status === 'fulfilled') {
        combined.push(...outcome.value);
      } else {
        const name = adapters[i]?.providerName || 'provider';
        const reason =
          outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
        errors.push(`${name}: ${reason}`);
      }
    }

    if (combined.length === 0 && errors.length > 0) {
      throw new Error(errors.join('; '));
    }

    return combined;
  }
}

/** Returns the configured legal job search API adapter. */
export function getJobSourceAdapter(providerOverride?: string): JobSourceAdapter {
  const provider = (providerOverride || env.JOB_API_PROVIDER).toLowerCase();
  if (provider === 'adzuna') return new AdzunaJobAdapter();
  if (provider === 'remoteok') return new RemoteOkJobAdapter();
  if (provider === 'jobicy') return new JobicyJobAdapter();
  if (provider === 'himalayas') return new HimalayasJobAdapter();
  if (provider === 'workingnomads') return new WorkingNomadsJobAdapter();
  if (provider === 'arbeitnow') return new ArbeitnowJobAdapter();
  if (provider === 'remotive') return new RemotiveJobAdapter();
  return new AllLiveJobsAdapter();
}
