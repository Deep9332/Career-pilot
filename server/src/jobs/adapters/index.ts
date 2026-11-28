import { env } from '../../config/env.js';
import { AdzunaJobAdapter } from './adzuna.adapter.js';
import { RemotiveJobAdapter } from './remotive.adapter.js';
import type { JobSourceAdapter } from './types.js';

/** Returns the configured legal job search API adapter. */
export function getJobSourceAdapter(providerOverride?: string): JobSourceAdapter {
  const provider = (providerOverride || env.JOB_API_PROVIDER).toLowerCase();
  if (provider === 'adzuna') {
    return new AdzunaJobAdapter();
  }
  return new RemotiveJobAdapter();
}
