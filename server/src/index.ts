import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { toNodeHandler } from 'better-auth/node';
import { env } from './config/env.js';
import { checkDatabaseConnection, prisma } from './config/prisma.js';
import { startWorkers, stopWorkers } from './jobs/workers.js';
import { auth } from './lib/auth.js';
import { initServerSentry } from './lib/sentry.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { adminRouter } from './routes/admin.js';
import { aiRouter } from './routes/ai.js';
import { applicationsRouter } from './routes/applications.js';
import { dashboardRouter } from './routes/dashboard.js';
import { emailsRouter } from './routes/emails.js';
import { interviewsRouter } from './routes/interviews.js';
import { jobsRouter } from './routes/jobs.js';
import { notificationsRouter } from './routes/notifications.js';
import { profileRouter } from './routes/profile.js';
import { recruiterRouter } from './routes/recruiter.js';
import { resumeRouter } from './routes/resume.js';
import { syncGmailInbox } from './services/email-inbox.service.js';
import { syncJobsFromSource } from './services/job.service.js';
import { ensureAdminAndCleanDemoUsers } from './scripts/seed-admin.js';

initServerSentry();

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: env.TRUSTED_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'production' ? 40 : 300,
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'production' ? 300 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth', authLimiter);

// Better Auth must be mounted before express.json() so request streams stay intact.
app.all('/api/auth/*', toNodeHandler(auth));

app.use('/api', apiLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  const isDbConnected = await checkDatabaseConnection();
  res.status(isDbConnected ? 200 : 503).json({
    status: isDbConnected ? 'ok' : 'degraded',
    service: 'careerpilot-server',
    database: isDbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json({
    user: req.user,
    session: req.session,
  });
});

app.use('/api/profile', profileRouter);
app.use('/api/resume', resumeRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/applications', applicationsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/interviews', interviewsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/emails', emailsRouter);
app.use('/api/recruiter', recruiterRouter);
app.use('/api/admin', adminRouter);

if (env.NODE_ENV === 'production') {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }
}

app.use(notFoundHandler);
app.use(errorHandler);

let gmailSyncTimer: NodeJS.Timeout | null = null;

const server = app.listen(env.PORT, () => {
  console.log(`CareerPilot server running at http://localhost:${env.PORT}`);
  void startWorkers().catch((err) => {
    console.error('Failed to start pg-boss workers:', err);
  });

  void prisma.job
    .deleteMany({ where: { source: 'careerpilot-curated' } })
    .then(async (deleted) => {
      if (deleted.count > 0) {
        console.log(`[Jobs Cleanup] Removed ${deleted.count} non-live curated demo jobs.`);
      }
      const liveCount = await prisma.job.count({ where: { isActive: true } });
      if (liveCount < 180) {
        const synced = await syncJobsFromSource({ provider: 'all' });
        console.log(
          `[Live Jobs Sync] Fetched ${synced.fetchedCount} real jobs (${synced.newCount} new).`
        );
      }
    })
    .catch((err) => console.error('[Live Jobs Init] Failed:', err));

  void ensureAdminAndCleanDemoUsers()
    .catch((err) => console.error('[Admin Seed] Failed:', err));

  if (env.GMAIL_USER && env.GMAIL_APP_PASSWORD) {
    void syncGmailInbox().catch((err) => {
      console.error('Initial Gmail IMAP sync failed:', err);
    });
    gmailSyncTimer = setInterval(() => {
      void syncGmailInbox().catch((err) => {
        console.error('Scheduled Gmail IMAP sync failed:', err);
      });
    }, 60_000);
  }
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (gmailSyncTimer) clearInterval(gmailSyncTimer);
  await stopWorkers().catch((err) => console.error('Error stopping pg-boss:', err));
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
