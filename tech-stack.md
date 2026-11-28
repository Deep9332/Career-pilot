# Tech Stack: CareerPilot

## Stack Overview

| Category | Technology | Role in CareerPilot |
|---|---|---|
| Languages | TypeScript, JavaScript, SQL | End-to-end type safety across client, server, and database |
| Frontend | React, Vite | Single-page web application with fast HMR and API proxy |
| UI Design | Tailwind CSS, shadcn/ui, Lucide Icons, Recharts | Accessible component library, semantic styling, and dashboard charts |
| API State & Forms | TanStack Query, Axios, React Hook Form | Server-state caching, mutations, and validated forms |
| Backend | Node.js, Express.js | REST API server, middleware, file upload, and worker orchestration |
| Database | PostgreSQL | Relational storage for users, resumes, jobs, matches, applications, notifications |
| ORM | Prisma | Schema modeling, migrations, and type-safe queries |
| Authentication | Better Auth (Prisma Adapter) | Secure registration, login, sessions, and password reset |
| Validation | Zod | Shared request, form, and structured AI output schemas |
| AI | Vercel AI SDK (`ai`, `@ai-sdk/openai`), OpenAI | Structured resume analysis, job matching, and interview prep generation |
| PDF Processing | `pdf-parse` or `unpdf` + `multer` | Server-side PDF validation and text extraction |
| Job Search | Supported Job API (e.g., Adzuna, The Muse, Remotive, or JSearch) | Legal API-based job discovery via pluggable source adapter |
| Email | SendGrid (`@sendgrid/mail`) | Transactional and scheduled email delivery |
| Background Jobs | `pg-boss` | PostgreSQL-backed cron schedules (6h job sync, reminders) and email queue |
| Testing | Playwright, Vitest | E2E browser workflows and unit/component verification |
| Error Tracking | Sentry (`@sentry/react`, `@sentry/node`) | Production error capture and diagnostics |
| Containerization | Docker, Docker Compose | Consistent local database and container runtime |
| Hosting & CI/CD | Vercel (Frontend), Railway (Backend, Worker, PostgreSQL), GitHub Actions | Automated CI checks and production hosting |
| Storage | Private Local Disk (dev) -> Cloud Object Storage / S3 / R2 (prod) | Private storage for uploaded PDF resumes |
| Tooling & Advanced | Git, GitHub, Claude Code, MCP (optional) | Source control, AI-assisted dev, optional MCP integration |

---

## Architectural Notes on Key Choices

1. **Better Auth + Express Ordering**: Mount Better Auth (`toNodeHandler(auth)`) at `/api/auth/*` **before** `express.json()` middleware so request bodies are parsed cleanly by Better Auth.
2. **Job Source Adapter Pattern**: Define a `JobSourceAdapter` interface in `server/src/jobs/adapters/` so API keys, rate limits, and availability can be verified during Phase 4 without coupling business logic to a single provider.
3. **Structured AI Outputs**: Use Vercel AI SDK `generateObject` (or `generateText` with `Output.object`) backed by Zod schemas so every AI response (resume analysis, match score, interview questions) is strictly typed and validated before saving to PostgreSQL.
4. **Cross-Origin Deployment Consideration**: If Frontend deploys on Vercel and Backend deploys on Railway, configure `TRUSTED_ORIGINS`, CORS `credentials: true`, and Better Auth cookie attributes (`SameSite=None; Secure`) in production — or optionally serve the built frontend from Railway for same-origin simplicity.

---

## Environment Variables (`server/.env`)

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port (default `3000`) |
| `NODE_ENV` | `development` or `production` |
| `CLIENT_URL` | Frontend base URL (e.g. `http://localhost:5173`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Cryptographic secret for session signing |
| `BETTER_AUTH_URL` | Backend auth base URL |
| `TRUSTED_ORIGINS` | Allowed CORS / Better Auth origins |
| `OPENAI_API_KEY` | OpenAI API key used by Vercel AI SDK |
| `JOB_API_PROVIDER` | Active adapter key (e.g. `adzuna`, `remotive`, `jsearch`) |
| `JOB_API_APP_ID` / `JOB_API_KEY` | Credentials for the chosen job search API |
| `SENDGRID_API_KEY` | SendGrid API key for sending emails |
| `SENDGRID_FROM_EMAIL` | Verified SendGrid sender address |
| `RESUME_STORAGE_DRIVER` | `local` (dev) or `s3` / `r2` (prod) |
| `S3_BUCKET` / `S3_REGION` / `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Private cloud storage config for production resumes |
| `SENTRY_DSN` | Optional Sentry DSN for backend error tracking |

Frontend (`client/.env`):
- `VITE_API_URL` (optional in dev if Vite proxy is configured, required for cross-origin production builds)
- `VITE_SENTRY_DSN` (optional)
