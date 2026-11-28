# CareerPilot — 3-Day / 15-Step Build Tracker

**Architecture**: **2 Panels** (`User Panel` + `Platform Admin Panel`) + **4 AI Upgrades** (*AI Cover Letter & Follow-Up Email Polish*, *Saved Jobs*, *AI Answer Feedback*, *AI Missing-Skill 7-Day Roadmap*).

---

## Day 1: Foundation, Database, Auth & Core Shell (Steps 1–5)

- [x] **Step 1 – Project Scaffolding & PostgreSQL Setup** *(Completed & Verified)*
  - `client/`, `server/`, `e2e/`, `docker-compose.yml` (`postgres:16-bookworm` on port `5433`), `.env.example`, DB check (`npm run db:check`), and `/api/health` (`200 OK`).
- [x] **Step 2 – Full Prisma Schema, Admin Seed & Initial Migration** *(Completed & Verified)*
  - Added Better Auth tables (`User` with `role` + `isActive`, `Session`, `Account`, `Verification`) and domain models (`Profile`, `Resume`, `Job`, `SavedJob`, `JobMatch`, `Application`, `Interview`, `Notification`, `JobSyncLog`), ran migration `20261127090012_init`, and seeded Admin & Demo User accounts.
- [x] **Step 3 – Express Backend, Better Auth & RBAC Middleware** *(Completed & Verified)*
  - Mounted Better Auth (`/api/auth/*` before `express.json()`), added `requireAuth`, `requireAdmin`, active-account check, Zod request validator, centralized error handler, `/api/me`, and `/api/admin/ping`.
- [x] **Step 4 – React Frontend UI System & Auth Pages** *(Completed & Verified)*
  - Configured Tailwind CSS v4, UI primitives (`Button`, `Input`, `Label`, `Card`, `Badge`, `Alert`), React Router, TanStack Query, Axios, Better Auth client, `ProtectedRoute`, `AdminRoute`, and `/login`, `/register`, `/forgot-password`, `/reset-password` pages.
- [x] **Step 5 – AppShell (User + Admin Nav), Profile, Settings & Auth Emails** *(Completed & Verified)*
  - Built responsive Sidebar + Header `AppShell` (role-aware Admin link), `GET`/`PUT /api/profile`, `ProfilePage`, `SettingsPage`, `TagInput`, and SendGrid Welcome + Password Reset emails (`mailer.ts` + dev preview fallback).

---

## Day 2: Resume AI, Job Finder, Matching & Application Tracker (Steps 6–10)

- [x] **Step 6 – Private PDF Upload & Text Extraction** *(Completed & Verified)*
  - Built private storage adapter ([storage.ts](./server/src/utils/storage.ts)), `multer` 5 MB upload + `%PDF-` magic-byte check + `unpdf` text extraction ([pdf.ts](./server/src/utils/pdf.ts)), `/api/resume` (`GET`, `POST /upload`, `DELETE /:id`), and [ResumeAnalyzerPage.tsx](./client/src/pages/ResumeAnalyzerPage.tsx).
- [x] **Step 7 – AI Resume Analyzer (Vercel AI SDK + OpenAI)** *(Completed & Verified)*
  - Installed `ai` + `@ai-sdk/openai`, built structured Zod resume analyzer ([resume-analyzer.ts](./server/src/ai/resume-analyzer.ts)) & [client.ts](./server/src/ai/client.ts), wired `POST /api/resume/analyze` and `POST /api/resume/:id/sync-skills`, and updated [ResumeAnalyzerPage.tsx](./client/src/pages/ResumeAnalyzerPage.tsx) with report cards + 1-click skill sync.
- [x] **Step 8 – Automatic Job Finder, Legal Job API & Saved Jobs** *(Completed & Verified)*
  - Built pluggable `JobSourceAdapter` ([remotive.adapter.ts](./server/src/jobs/adapters/remotive.adapter.ts), [adzuna.adapter.ts](./server/src/jobs/adapters/adzuna.adapter.ts)), `(source, externalId)` deduplication + `JobSyncLog`, `/api/jobs` + `/api/jobs/saved` + `/api/jobs/:id/save` ([job.service.ts](./server/src/services/job.service.ts)), and [FindJobsPage.tsx](./client/src/pages/FindJobsPage.tsx).
- [x] **Step 9 – Job Matching, 7-Day Missing-Skill Roadmap & Job Details** *(Completed; OpenAI Billing/Free Key Needed for Live AI)*
  - Built structured `jobMatch` + `learningRoadmap` pipeline ([job-matcher.ts](./server/src/ai/job-matcher.ts)), `GET /api/jobs/:id/match` & `POST /api/jobs/:id/roadmap` ([job.service.ts](./server/src/services/job.service.ts)), and [JobDetailsPage.tsx](./client/src/pages/JobDetailsPage.tsx). Live test reached OpenAI cleanly and returned `503 AI_PROVIDER_UNAVAILABLE` (`credit_balance_exhausted`).
- [x] **Step 10 – Application Tracker & AI Cover Letter / Follow-Up Email Polish** *(Completed & Verified)*
  - Built `/api/applications` CRUD + `STATUS_UPDATE` email trigger ([application.service.ts](./server/src/services/application.service.ts)), `POST /api/ai/email-polish` ([email-polish.ts](./server/src/ai/email-polish.ts)), and [ApplicationsPage.tsx](./client/src/pages/ApplicationsPage.tsx) with Table/Board views, inline status updates, Email Polish modal, and CSV export.

---

## Day 3: Interview Prep, Workers, Admin Panel, Dashboard & Launch (Steps 11–15)

- [x] **Step 11 – AI Interview Prep & AI Answer Feedback** *(Completed & Verified)*
  - Built [interview-prep.ts](./server/src/ai/interview-prep.ts), `/api/interviews` CRUD + `/generate-prep` + `/evaluate-answer` ([interview.service.ts](./server/src/services/interview.service.ts)), and [InterviewPrepPage.tsx](./client/src/pages/InterviewPrepPage.tsx) with schedule management, HR/Tech/Role tabs, hide/reveal sample answers, and answer evaluation.
- [x] **Step 12 – `pg-boss` Workers, Crons & All 6 Email Templates** *(Completed & Verified)*
  - Installed `pg-boss`, built [queue.ts](./server/src/jobs/queue.ts) & [workers.ts](./server/src/jobs/workers.ts) (`sync-jobs-cron`, `match-new-jobs`, `check-reminders-cron`, `send-email`), wired all 6 SendGrid templates in [mailer.ts](./server/src/emails/mailer.ts), and added `SENDGRID_API_KEY` to `server/.env`.
- [x] **Step 13 – Notifications, User Dashboard & Platform Admin Panel** *(Completed & Verified)*
  - Built `/api/notifications`, `/api/dashboard` ([dashboard.service.ts](./server/src/services/dashboard.service.ts)), and `/api/admin/*` ([admin.service.ts](./server/src/services/admin.service.ts)), plus [NotificationsPage.tsx](./client/src/pages/NotificationsPage.tsx), [DashboardPage.tsx](./client/src/pages/DashboardPage.tsx) (Recharts), and [AdminPage.tsx](./client/src/pages/AdminPage.tsx).
- [x] **Step 14 – Security Hardening, Sentry & Automated Tests** *(Completed & Verified)*
  - Added `express-rate-limit` (`/api/auth` + `/api`), Sentry (`@sentry/node` in [sentry.ts](./server/src/lib/sentry.ts) & `@sentry/react` in [main.tsx](./client/src/main.tsx)), Vitest unit tests ([security-and-utils.test.ts](./server/tests/security-and-utils.test.ts) — 4/4 passed), and Playwright E2E suite ([playwright.config.ts](./playwright.config.ts), [careerpilot.spec.ts](./e2e/careerpilot.spec.ts)).
- [x] **Step 15 – Docker, CI/CD, Deployment & Final Demo** *(Completed & Verified)*
  - Created [Dockerfile](./Dockerfile), [.dockerignore](./.dockerignore), [railway.toml](./railway.toml), [client/vercel.json](./client/vercel.json), [.github/workflows/ci.yml](./.github/workflows/ci.yml), and production static serving in [server/src/index.ts](./server/src/index.ts). Verified `npm test` (4/4), `server` build, and `client` build (`tsc -b && vite build`).
