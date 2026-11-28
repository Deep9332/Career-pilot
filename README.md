# CareerPilot

**Smart Career & Job Application Management Platform** (Medium-level Full Stack + AI Project)

CareerPilot helps job seekers upload their resume, extract skills with AI, automatically discover matching jobs from supported job APIs, score resume-to-job compatibility, prepare for interviews with AI, track applications end to end, and receive timely email alerts.

## Planning Documents

- [project-scope.md](./project-scope.md) — Complete functional scope, 10 modules, 11 pages (User + Admin panels), out-of-scope boundaries, and final demo flow
- [tech-stack.md](./tech-stack.md) — Technology stack, library roles, external integrations, and environment variables
- [implementation-plan.md](./implementation-plan.md) — Full architecture, database schema, REST API specification, background job pipeline, security plan, and build checklist
- [3-day-roadmap.md](./3-day-roadmap.md) — Active 3-Day / 15-Step build tracker (Step 1 done, Steps 2–15 remaining)

## Target Folder Structure

```text
careerpilot/
├── client/                  # React + Vite + TypeScript frontend
│   └── src/
│       ├── components/      # Reusable UI & shadcn/ui primitives
│       ├── pages/           # 11 application pages (User + Admin)
│       ├── layouts/         # Auth & protected dashboard layouts
│       ├── hooks/           # TanStack Query & custom React hooks
│       ├── services/        # Typed API client functions
│       ├── context/         # Auth/session & theme helpers
│       └── types/           # Client-side TypeScript types
├── server/                  # Node.js + Express + TypeScript backend
│   ├── src/
│   │   ├── routes/          # Express route definitions
│   │   ├── controllers/     # Request handlers & response formatting
│   │   ├── services/        # Business logic & ownership checks
│   │   ├── middleware/      # Better Auth guard, Zod validation, upload, errors
│   │   ├── ai/              # Vercel AI SDK + OpenAI pipelines
│   │   ├── jobs/            # Job API adapters & pg-boss workers/crons
│   │   ├── emails/          # SendGrid client & 6 email templates
│   │   └── utils/           # PDF text extraction, storage, helpers
│   └── prisma/
│       └── schema.prisma    # PostgreSQL schema & migrations
├── e2e/                     # Playwright end-to-end test suite
├── .env.example             # Environment variable template
├── docker-compose.yml       # Local PostgreSQL & containerized app setup
├── project-scope.md
├── tech-stack.md
├── implementation-plan.md
└── README.md
```

## Development Timeline

- **Active Sprint**: 3-Day / 15-Step build plan tracked in [3-day-roadmap.md](./3-day-roadmap.md) (originally scoped in [implementation-plan.md](./implementation-plan.md)).
