# Implementation Plan: CareerPilot

> **Project**: CareerPilot – Smart Career & Job Application Management Platform  
> **Scope**: Medium-level Full Stack + AI Project (10 Modules, 11 Pages, User + Admin Panels, 9+ Domain Models)  
> **Execution Plan**: 3-Day Intensive 15-Step Sprint (see [3-day-roadmap.md](./3-day-roadmap.md))

---

## 1. System Architecture & Data Flow

```mermaid
flowchart LR
    U["User Browser (React + Vite)"] -->|"HTTPS + Session Cookie"| API["Express API + Better Auth"]
    API -->|"Prisma ORM"| DB[("PostgreSQL")]
    API -->|"PDF Upload"| ST["Private Storage (Local / Cloud)"]
    API -->|"Structured Prompts"| AI["Vercel AI SDK + OpenAI"]
    API -->|"Enqueue Jobs"| Q[("pg-boss Queue")]
    W["Background Worker (pg-boss)"] -->|"6h Cron Sync"| JAPI["Supported Job API"]
    W -->|"Save & Deduplicate"| DB
    W -->|"Skill Match & Score"| AI
    W -->|"Send Alerts & Reminders"| SG["SendGrid Email"]
    API -->|"Errors"| SEN["Sentry"]
    W -->|"Errors"| SEN
```

### Core Architectural Decisions
1. **Separate `client/` and `server/` workspaces** with clear separation of concerns (pages/hooks/services on client; routes/controllers/services/ai/jobs/emails on server).
2. **Database-backed job queue (`pg-boss`)** inside PostgreSQL — eliminates needing a separate Redis instance on Railway while supporting reliable 6-hour cron syncs, scheduled reminders, and retried SendGrid emails.
3. **Strict user ownership isolation** — every service query filters by `userId: req.user.id` from the validated Better Auth session.
4. **Honest AI & Job Source behavior**:
   - Match percentage is labeled as an AI estimate, never a guarantee.
   - If an external job API is down or rate-limited, errors are logged cleanly without generating synthetic/fake jobs.
   - No unauthorized scraping of LinkedIn/Indeed.

---

## 2. Database Design (PostgreSQL + Prisma)

Along with Better Auth's required auth tables (`User`, `Session`, `Account`, `Verification`), the domain schema uses 9 core domain models plus `User`:

| Table | Key Fields & Constraints | Relations |
|---|---|---|
| `User` | `id`, `name`, `email` (unique), `emailVerified`, `image`, `role` (`USER \| ADMIN`, default `USER`), `isActive` (bool, default `true`), `createdAt`, `updatedAt` | Has 1 `Profile`, many `Resume`, `SavedJob`, `JobMatch`, `Application`, `Interview`, `Notification`, `JobSyncLog` |
| `Session` / `Account` / `Verification` | Better Auth standard session, password hash (`Account`), and reset token (`Verification`) fields | Belongs to `User` |
| `Profile` | `id`, `userId` (unique), `location`, `headline`, `education` (JSON), `skills` (`String[]`), `experienceYears`, `experienceSummary`, `preferredRoles` (`String[]`), `preferredLocations` (`String[]`), `emailAlertsEnabled` (bool, default `true`), `statusEmailEnabled` (bool, default `true`), `minMatchScore` (int, default `60`), `updatedAt` | Belongs to `User` |
| `Resume` | `id`, `userId`, `fileName`, `storageKey`, `fileSizeBytes`, `mimeType`, `extractedText`, `extractedSkills` (`String[]`), `strengths` (`String[]`), `missingInfo` (`String[]`), `suggestions` (`String[]`), `isActive` (bool), `createdAt`, `updatedAt` | Belongs to `User` |
| `Job` | `id`, `externalId`, `source`, `title`, `company`, `location`, `workMode`, `description`, `requiredSkills` (`String[]`), `salaryText`, `applyUrl`, `isActive` (bool, default `true`), `createdByAdmin` (bool, default `false`), `postedAt`, `fetchedAt`, **unique `[source, externalId]`** | Has many `JobMatch`, `SavedJob`, `Application` |
| `SavedJob` | `id`, `userId`, `jobId`, `createdAt`, **unique `[userId, jobId]`** | Belongs to `User`, `Job` |
| `JobMatch` | `id`, `userId`, `jobId`, `resumeId` (nullable), `matchScore` (0–100), `matchingSkills` (`String[]`), `missingSkills` (`String[]`), `suggestions` (`String[]`), `learningRoadmap` (JSON, nullable), `notifiedAt` (`DateTime?`), `createdAt`, `updatedAt`, **unique `[userId, jobId]`** | Belongs to `User`, `Job`, `Resume` |
| `Application` | `id`, `userId`, `jobId` (nullable), `company`, `roleTitle`, `status` (`APPLIED \| SHORTLISTED \| INTERVIEW \| SELECTED \| REJECTED`), `appliedDate`, `followUpDate` (nullable), `followUpRemindedAt` (nullable), `salary`, `applyUrl`, `notes`, `coverLetterDraft` (nullable), `followUpDraft` (nullable), `createdAt`, `updatedAt` | Belongs to `User`, optional `Job`; has many `Interview` |
| `Interview` | `id`, `userId`, `applicationId` (nullable), `company`, `roleTitle`, `roundName`, `scheduledAt`, `reminderSentAt` (nullable), `prepQuestions` (JSON), `notes`, `status` (`SCHEDULED \| COMPLETED \| CANCELLED`), `createdAt`, `updatedAt` | Belongs to `User`, optional `Application` |
| `Notification` | `id`, `userId`, `type` (`WELCOME \| NEW_JOB_ALERT \| INTERVIEW_REMINDER \| FOLLOW_UP_REMINDER \| STATUS_UPDATE \| PASSWORD_RESET`), `subject`, `bodyPreview`, `jobId` (nullable), `applicationId` (nullable), `interviewId` (nullable), `deliveryStatus` (`QUEUED \| SENT \| FAILED`), `errorMessage`, `sentAt`, `readAt`, `createdAt` | Belongs to `User` |
| `JobSyncLog` | `id`, `provider`, `status` (`SUCCESS \| FAILED`), `fetchedCount`, `newCount`, `errorMessage` (nullable), `triggeredById` (nullable), `createdAt` | Optional `User` (`triggeredBy`) |

---

## 3. REST API Plan

### Authentication (Handled via Better Auth at `/api/auth/*`)
- `POST /api/auth/sign-up/email` (Register + triggers `WELCOME` email)
- `POST /api/auth/sign-in/email` (Login)
- `POST /api/auth/sign-out` (Logout)
- `POST /api/auth/request-password-reset` & `POST /api/auth/reset-password` (Forgot/Reset password via SendGrid)
- `GET /api/auth/get-session` (Current session)
*(Note: Thin route documentation or helper wrappers can map clean client calls while keeping Better Auth security intact.)*

### Protected Domain Endpoints (`requireAuth` middleware on all below)
| Endpoint | Method | Purpose |
|---|---|---|
| `/api/profile` | `GET` / `PUT` | Read or update profile, education, skills, preferences, and notification settings |
| `/api/resume` | `GET` | List user's uploaded resumes & latest analysis |
| `/api/resume/upload` | `POST` | Validate & privately store PDF, extract raw text, create `Resume` record |
| `/api/resume/analyze` | `POST` | Run AI Resume Analyzer (skills, strengths, missing info, general & role-specific tips) |
| `/api/resume/:id` | `DELETE` | Delete resume file from private storage and database |
| `/api/jobs` | `GET` | Paginated jobs list filtered by user preferences, search query, location, and match score |
| `/api/jobs/saved` | `GET` | List user's bookmarked/saved jobs |
| `/api/jobs/:id/save` | `POST` / `DELETE` | Bookmark or remove a saved job |
| `/api/jobs/sync` | `POST` | Manually trigger supported Job API sync & enqueue matching |
| `/api/jobs/:id` | `GET` | Get full job description |
| `/api/jobs/:id/match` | `GET` | Get cached `JobMatch` or compute on-demand via AI (`matchScore`, skills, suggestions) |
| `/api/jobs/:id/roadmap` | `POST` | AI-generate a 7-day learning checklist for missing skills on `JobMatch` |
| `/api/applications` | `GET` / `POST` | List applications (filter by status) or create from discovered job / manual form |
| `/api/applications/:id` | `PUT` / `DELETE` | Update status/notes/follow-up date (enqueues `STATUS_UPDATE` email on status change) or delete |
| `/api/ai/email-polish` | `POST` | Generate or polish tailored Cover Letter & Follow-Up Email drafts |
| `/api/interviews` | `GET` / `POST` | List or schedule interview records |
| `/api/interviews/generate-prep` | `POST` | AI-generate HR, technical, and role-specific questions with sample answers |
| `/api/interviews/evaluate-answer` | `POST` | AI-evaluate user's practice answer (`1–10` score + improvement feedback) |
| `/api/interviews/:id` | `PUT` / `DELETE` | Update interview notes/date/status or delete |
| `/api/notifications` | `GET` | List user notification & email history |
| `/api/notifications/:id/read` | `PATCH` | Mark notification as read |
| `/api/dashboard` | `GET` | Aggregated KPI counts, monthly activity series, and recent job alerts |

### Admin Endpoints (`requireAuth` + `requireAdmin` middleware)
| Endpoint | Method | Purpose |
|---|---|---|
| `/api/admin/overview` | `GET` | Platform-wide KPI counts (users, jobs, applications, failed emails) |
| `/api/admin/users` | `GET` | List users with role, activity counts, and active status |
| `/api/admin/users/:id` | `PATCH` | Toggle user `isActive` (block/unblock) or update `role` |
| `/api/admin/jobs` | `GET` / `POST` | List all jobs (including hidden) or manually create a featured job |
| `/api/admin/jobs/:id` | `PATCH` / `DELETE` | Toggle job `isActive` visibility or delete job |
| `/api/admin/jobs/sync` | `POST` | Admin-triggered Job API sync & log recording |
| `/api/admin/logs` | `GET` | View `JobSyncLog` history and `Notification` delivery logs |

---

## 4. Automatic Job Finder & Email Alert Pipeline (`pg-boss` + SendGrid)

1. **`sync-jobs-cron` (`0 */6 * * *`)**:
   - Calls active `JobSourceAdapter` (respecting API quotas and paging).
   - If the external API fails or times out, logs structured error (and reports to Sentry) without creating mock jobs.
   - Upserts into `Job` using `(source, externalId)` to ignore duplicates; collects IDs of newly inserted jobs.
   - Enqueues `match-new-jobs` for users with `Profile.emailAlertsEnabled = true`.
2. **`match-new-jobs` worker**:
   - Pre-filters new jobs against each user's `preferredRoles`, `preferredLocations`, and baseline skill overlap to avoid unnecessary AI token spend.
   - Computes AI match breakdown and saves `JobMatch`.
   - If `matchScore >= Profile.minMatchScore` AND `JobMatch.notifiedAt IS NULL`, atomically stamps `notifiedAt` and creates a `Notification` (`QUEUED`) + enqueues `send-email`.
3. **`check-reminders-cron` (hourly)**:
   - Finds upcoming `Interview` records within the reminder window (`reminderSentAt IS NULL`) -> stamps `reminderSentAt` and enqueues `INTERVIEW_REMINDER`.
   - Finds `Application` records with `followUpDate <= today` and `followUpRemindedAt IS NULL` -> stamps `followUpRemindedAt` and enqueues `FOLLOW_UP_REMINDER`.
4. **`send-email` worker (SendGrid)**:
   - Renders clean HTML/text template for each of the 6 email types (`WELCOME`, `NEW_JOB_ALERT`, `INTERVIEW_REMINDER`, `FOLLOW_UP_REMINDER`, `STATUS_UPDATE`, `PASSWORD_RESET`).
   - Sends via SendGrid with `pg-boss` exponential backoff retries; records `SENT` or `FAILED` in `Notification`.

---

## 5. Phased Development Roadmap (4–5 Weeks)

### Phase 1: Foundation, UI Shell & Authentication (Days 1–5)
- [x] Initialize `careerpilot/` structure (`client/`, `server/`, `e2e/`, `.env.example`, `.gitignore`, `docker-compose.yml`)
- [x] Set up React + Vite + TypeScript + Tailwind CSS + shadcn/ui + React Router + TanStack Query in `client/`
- [x] Set up Express + TypeScript + Zod + PostgreSQL + Prisma base setup in `server/`
- [x] Configure Better Auth with Prisma adapter (`User`, `Session`, `Account`, `Verification`) + RBAC (`USER` / `ADMIN`)
- [x] Build Auth pages: Register, Login, Forgot Password, Reset Password
- [x] Add `ProtectedRoute` / `AdminRoute` wrappers and responsive AppShell layout (Sidebar + Header + 11-page navigation)

### Phase 2: Database Core, Profile, Settings & Auth Emails (Days 6–11)
- [x] Complete Prisma schema for all 9 domain models (`Profile`, `Resume`, `Job`, `SavedJob`, `JobMatch`, `Application`, `Interview`, `Notification`, `JobSyncLog`) and run initial migration + Admin/User seed
- [x] Implement `GET / PUT /api/profile` with Zod validation and user ownership enforcement
- [x] Build **My Profile** page (location, education list, skill tags, experience, preferred roles & locations)
- [x] Build **Settings** page (email alert toggle, status update email toggle, minimum match score threshold, password change)
- [x] Configure SendGrid email service and wire **Welcome Email** (post-signup) & **Password Reset Email**

### Phase 3: Resume Upload & AI Resume Analyzer (Days 12–16)
- [x] Implement private file storage adapter (local private folder in dev, cloud bucket in prod)
- [x] Build `POST /api/resume/upload` with strict MIME + `%PDF-` magic-byte validation, size limit (e.g., 5 MB), and PDF text extraction
- [x] Implement `DELETE /api/resume/:id` (removes DB record and stored file)
- [x] Build `POST /api/resume/analyze` using Vercel AI SDK + OpenAI with Zod structured output (extracted skills, strengths, missing info, general & job-tailored tips)
- [x] Build **Resume Analyzer** page (upload dropzone, analysis report cards, one-click "Sync Extracted Skills to Profile")

### Phase 4: Automatic Job Finder, AI Matching & Application Tracker (Days 17–23)
- [x] Verify chosen legal Job Search API credentials/limits and implement `JobSourceAdapter`
- [x] Implement job ingestion & deduplication (`(source, externalId)`) and `POST /api/jobs/sync` + `GET /api/jobs` + `GET /api/jobs/:id`
- [x] Implement `GET /api/jobs/:id/match` with AI comparison (`JobMatch` caching, matching skills, missing skills, suggestions) + `POST /api/jobs/:id/roadmap` (7-day learning checklist)
- [x] Implement Saved Jobs (`GET /api/jobs/saved`, `POST / DELETE /api/jobs/:id/save`)
- [x] Build **Find Jobs** page (filters, preference matching, sync button, bookmark toggle, Saved Jobs tab, "New" badges) and **Job Details** page (match gauge, skill gap chips, 7-day learning roadmap, estimate disclaimer, quick Apply/Track CTA)
- [x] Implement Applications API (`GET`, `POST`, `PUT`, `DELETE /api/applications`) + `POST /api/ai/email-polish` (Cover Letter & Follow-up Email generator/polish)
- [x] Build **My Applications** page (table/board views, add manual or from job, inline status update, follow-up date, notes, AI Cover Letter / Follow-up Email modal, apply link)

### Phase 5: Interview Prep, `pg-boss` Workers & Full Email System (Days 24–29)
- [x] Initialize `pg-boss` worker bootstrap & graceful shutdown alongside Express server
- [x] Register 6-hour `sync-jobs-cron`, `match-new-jobs` worker, hourly `check-reminders-cron`, and `send-email` worker
- [x] Implement all remaining SendGrid templates (`NEW_JOB_ALERT`, `INTERVIEW_REMINDER`, `FOLLOW_UP_REMINDER`, `STATUS_UPDATE`) with strict duplicate prevention
- [x] Implement Interviews API (`/api/interviews`), AI Prep endpoint (`/api/interviews/generate-prep`), and Answer Evaluator (`/api/interviews/evaluate-answer`)
- [x] Build **Interview Preparation** page (HR/Technical/Role questions, sample answer toggle, practice mode with AI answer score + feedback, interview schedule & notes)
- [x] Build **Notifications & Reminders** page (email/alert history, filter by type, mark as read)

### Phase 6: Dashboard Analytics, Admin Panel, Security, Testing & Deployment (Days 30–34)
- [x] Implement `GET /api/dashboard` aggregation endpoint (KPI counts, monthly application chart data, recent alerts)
- [x] Build **Dashboard** page with summary cards, monthly activity chart (Recharts), and recent alerts panel
- [x] Implement `/api/admin/*` routes (`requireAdmin`) and build **Admin Panel (`/admin`)** page (overview, users, jobs/manual add/sync, email & sync logs)
- [x] Security audit: auth rate limiting, Helmet/CORS config, ownership + RBAC checks on every ID route, AI error fallbacks, private resume access control
- [x] Integrate Sentry (`@sentry/react` & `@sentry/node`)
- [x] Write Playwright E2E test suite covering: register/login, profile update, resume analysis, job list/match, application status tracking
- [x] Create `Dockerfile`, `docker-compose.yml`, and GitHub Actions CI workflow (typecheck + build + tests)
- [x] Deploy Frontend (Vercel or Railway), Backend + Worker + PostgreSQL (Railway), Cloud Resume Storage, and verify SendGrid sender in production
- [x] Rehearse the 10-step Final Project Demonstration end-to-end
