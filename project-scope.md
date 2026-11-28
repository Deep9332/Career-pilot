# Project Scope: CareerPilot

## Overview

**CareerPilot** is a Smart Career & Job Application Management Platform where job seekers can register, upload their PDF resume, automatically discover new jobs from connected job sources, run AI-powered resume analysis and job skill matching, prepare for interviews, track job applications, and receive automated email alerts.

---

## Core End-to-End Workflow

1. **User Registration**: User creates an account and adds profile details, skills, and preferences.
2. **Resume Upload**: User uploads a PDF resume; AI extracts skills and evaluates resume quality.
3. **Automatic Job Finder**: Background workers collect new jobs from supported job APIs and deduplicate them.
4. **AI Job Matching**: AI compares the user's resume/skills against job descriptions and computes a match score plus skill gaps.
5. **Email Notification**: When a qualifying new matching job is found, an automated email alert is queued and sent.
6. **Application Tracking**: User applies to jobs and tracks progress through structured application statuses.

---

## Functional Modules (10 Modules)

### Module 1 – User Authentication (Better Auth)
- User registration and login (email/password)
- Logout and persistent session handling
- Forgot password & reset password flow (via SendGrid email token)
- Protected user routes and session-scoped user context

### Module 2 – User Profile & Resume Management
- Basic profile: name, email, location
- Education details, skills, and experience summary
- Preferred job roles and preferred locations
- PDF resume upload, replacement/update, and deletion
- AI-assisted skill extraction synced to profile

### Module 3 – Automatic Job Finder
- Fetch job listings from legal, supported job APIs (never scrape LinkedIn/Indeed without permission)
- Collect job title, company, location, description, salary (when available), and apply link
- Store jobs in PostgreSQL and deduplicate via `(source, externalId)`
- Filter discovered jobs using user role, skill, and location preferences
- Bookmark / Save jobs (`SavedJob`) to review later in a dedicated Saved Jobs tab
- **Outage Rule**: If an external job source is unavailable, log the error and retry later; never generate fake jobs

### Module 4 – AI Job Matching
- Compare user resume/profile skills against job requirements
- Return:
  - Estimated match percentage (`0–100%`)
  - Matching skills list
  - Missing skills list
  - Actionable improvement suggestions
  - **AI Missing-Skill Mini Roadmap**: Generate a focused 7-day learning checklist for missing skills
- Display clear disclaimer that the match percentage is an AI estimate, not a guarantee of selection

### Module 5 – AI Resume Analyzer
- PDF upload with type and size validation
- Automated skills extraction
- Strengths identification
- Missing information detection (e.g., metrics, summary, links, key sections)
- General resume improvement suggestions and role/job-tailored recommendations

### Module 6 – Job Application Tracker
- Add applications manually or directly from a discovered job
- Track status transitions:
  - `Applied`
  - `Shortlisted`
  - `Interview`
  - `Selected`
  - `Rejected`
- Store company, job role, application date, follow-up date, salary, notes, and apply URL
- **AI Cover Letter + Follow-Up Email Polish**: 1-click generation and AI tone polishing for job-tailored cover letters and follow-up emails (copy or send via email)

### Module 7 – AI Interview Preparation
- Generate HR interview questions, technical questions, and job-role-specific questions
- Provide AI-generated sample answers
- Interactive practice mode (hide/reveal answers, personal answer notes)
- **AI Answer Feedback**: User writes their own answer and receives an AI score (`1–10`) plus specific improvement tips
- Manage upcoming & past interview records (date, round, notes)

### Module 8 – Email & Notification System (SendGrid + pg-boss)
| Email Type | Trigger |
|---|---|
| Welcome Email | Immediately after user registration |
| New Job Alert | When a new job meets user match criteria and has not been alerted yet |
| Interview Reminder | Scheduled before an upcoming interview |
| Follow-up Reminder | On a tracked application's follow-up date |
| Status Update | When an application status changes (when enabled) |
| Password Reset | On forgot-password request |

- Enforce idempotent deduplication so a user never receives repeat alerts for the same job
- Allow users to toggle email notifications ON/OFF in Settings

### Module 9 – Dashboard & Analytics
- KPI summary cards:
  - Total jobs found
  - Matching jobs
  - Total applications
  - Interviews scheduled
  - Selected / Rejected counts
- Monthly application activity chart
- Recent job alerts and upcoming reminders feed

### Module 10 – Platform Admin Panel (`role: ADMIN`)
- Role-based access control (`USER` vs `ADMIN` via `requireAuth` + `requireAdmin`)
- Admin Overview KPIs: total users, active jobs, applications tracked, and email/sync health
- User Management: view registered users, toggle account status (`isActive` block/unblock), and manage roles
- Job Feed & Sync Control: manually trigger Job API sync, inspect sync logs (`JobSyncLog`), toggle job visibility (`isActive`), and create/curate manual jobs
- Email & System Logs: monitor `Notification` delivery status (`QUEUED`, `SENT`, `FAILED`) and job sync errors

---

## Application Pages (11 Pages)

| No. | Page | Route | Purpose |
|---|---|---|---|
| 1 | Register / Login | `/login`, `/register`, `/forgot-password`, `/reset-password` | Account registration, sign-in, and password recovery |
| 2 | Dashboard | `/dashboard` | Overall career KPIs, monthly chart, and recent alerts |
| 3 | My Profile | `/profile` | Skills, education, experience, and job preferences |
| 4 | Resume Analyzer | `/resume-analyzer` | PDF upload, AI extraction, strengths, and suggestions |
| 5 | Find Jobs | `/jobs` | Automatically discovered jobs with filters, match badges, and Saved Jobs tab |
| 6 | Job Details | `/jobs/:id` | Full job info, AI match breakdown, 7-day roadmap, and Apply/Prep actions |
| 7 | My Applications | `/applications` | Application CRUD, status tracking, AI cover letter/email polish, notes, and follow-up dates |
| 8 | Interview Preparation | `/interview-prep` | AI HR/technical/role questions, practice view, AI answer score/feedback, interview records |
| 9 | Notifications & Reminders | `/notifications` | History of job alerts, interview reminders, and status updates |
| 10 | Settings | `/settings` | Alert toggles, match threshold, and account preferences |
| 11 | Admin Panel | `/admin` | Admin-only overview, user management, job curation/sync, and email/worker logs |

---

## Out of Scope (Not Planned for v1)

To keep the project focused and maintainable at a medium full-stack scope, the following are deferred to future versions:
- Employer / company registration portals
- Company job-posting dashboard
- Full Applicant Tracking System (ATS) / recruitment suite
- Real-time recruiter–applicant chat
- Paid subscriptions / billing
- Native mobile application
- Complex multi-portal scraping or unauthorized portal integrations

---

## Final Project Demonstration Flow

1. User registers and logs in.
2. User fills out profile skills and preferred location.
3. User uploads a PDF resume.
4. AI analyzes the resume and highlights strengths, missing info, and extracted skills.
5. Automatic Job Finder syncs new jobs from the connected API source.
6. AI calculates job match percentages and skill gaps.
7. User receives an email alert for a qualifying new matching job.
8. User opens the job details, applies, and adds it to the Application Tracker.
9. User updates the application status (e.g., `Applied` -> `Shortlisted` -> `Interview`), generates an AI follow-up email/cover letter, and practices AI interview questions with answer feedback.
10. User reviews overall career progress on the Dashboard.
11. Admin logs in to `/admin` to view platform KPIs, trigger/inspect job sync logs, manage users, curate jobs, and monitor email delivery logs.
