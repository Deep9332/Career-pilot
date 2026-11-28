import * as Sentry from '@sentry/node';
import { env } from '../config/env.js';

let sentryEnabled = false;

/** Initializes Sentry on the backend if SENTRY_DSN is configured. */
export function initServerSentry() {
  if (!env.SENTRY_DSN) return;

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.NODE_ENV === 'production' ? 0.2 : 1.0,
  });
  sentryEnabled = true;
}

/** Captures unexpected 5xx exceptions in Sentry when enabled. */
export function captureServerException(err: unknown) {
  if (!sentryEnabled) return;
  Sentry.captureException(err);
}
