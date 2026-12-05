import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';
import { researchCompanyContext, type CompanyIntelligence } from './company-research.js';

const questionItemSchema = z.object({
  question: z.string().trim().min(1),
  sampleAnswer: z.string().trim().min(1),
  focusTip: z.string().trim().min(1),
});

export const companyInsightSchema = z.object({
  companyName: z.string(),
  headquarters: z.string().optional(),
  officialWebsite: z.string().optional(),
  industry: z.string(),
  summary: z.string(),
  interviewFocus: z.array(z.string()),
  webReferences: z
    .array(
      z.object({
        title: z.string(),
        url: z.string(),
      })
    )
    .optional(),
  source: z.string(),
});

function toCompanyInsight(intel: CompanyIntelligence) {
  return {
    companyName: intel.companyName,
    headquarters: intel.headquarters,
    officialWebsite: intel.officialWebsite,
    industry: intel.industry,
    summary: intel.summary,
    interviewFocus: intel.interviewFocus,
    webReferences: intel.webReferences,
    source: intel.source,
  };
}

export const interviewPrepSchema = z.object({
  hrQuestions: z.array(questionItemSchema).min(8).max(10),
  technicalQuestions: z.array(questionItemSchema).min(8).max(10),
  roleQuestions: z.array(questionItemSchema).min(8).max(10),
  companyInsight: companyInsightSchema.optional(),
});

export type InterviewPrepResult = z.infer<typeof interviewPrepSchema>;

export const answerEvaluationSchema = z.object({
  score: z.number().int().min(1).max(10),
  strengths: z.array(z.string().trim().min(1)).min(1).max(4),
  improvements: z.array(z.string().trim().min(1)).min(1).max(4),
  betterAnswer: z.string().trim().min(1),
});

export type AnswerEvaluationResult = z.infer<typeof answerEvaluationSchema>;

type RoleTrack = 'frontend' | 'backend' | 'data' | 'product' | 'business' | 'engineering';

function inferRoleTrack(roleTitle: string): RoleTrack {
  const r = roleTitle.toLowerCase();
  if (/(frontend|react|vue|angular|ui engineer|web developer|mobile|flutter)/.test(r)) {
    return 'frontend';
  }
  if (/(backend|api|node|java|spring|golang|python|microservices|devops|cloud|sre)/.test(r)) {
    return 'backend';
  }
  if (/(data|ml|ai|analytics|scientist|bi|machine learning|sql)/.test(r)) {
    return 'data';
  }
  if (/(product|pm|designer|ux|ui\/ux|scrum|project manager)/.test(r)) {
    return 'product';
  }
  if (/(account|billing|finance|sales|marketing|hr|recruit|operations|support|analyst|executive)/.test(r)) {
    return 'business';
  }
  return 'engineering';
}

function buildRoleSpecificTechnicalQuestions(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
  intel: CompanyIntelligence;
}): Array<{ question: string; sampleAnswer: string; focusTip: string }> {
  const track = inferRoleTrack(params.roleTitle);
  const topSkill = params.skills[0] || (track === 'business' ? 'domain workflows' : 'your primary stack');
  const secondSkill = params.skills[1] || (track === 'business' ? 'stakeholder reporting' : 'API & database design');
  const thirdSkill = params.skills[2] || (track === 'business' ? 'Excel / SQL auditing' : 'testing & performance tuning');
  const productArea = params.intel.productsOrFocus[0] || params.intel.industry;
  const secondProduct = params.intel.productsOrFocus[1] || params.intel.industry;

  if (track === 'frontend') {
    return [
      {
        question: `For ${params.company}’s ${productArea}, how would you use ${topSkill} to keep page loads fast and interactions jitter-free even on slow mobile networks?`,
        sampleAnswer: `At ${params.company}, I would combine route-level code splitting, memoized rendering, optimistic UI updates, API response caching, and asset compression in ${topSkill} while measuring Core Web Vitals (LCP/INP) on throttled 4G devices.`,
        focusTip: `Connect ${topSkill} optimizations directly to user conversion on ${productArea}.`,
      },
      {
        question: `Scenario at ${params.company}: ${params.intel.domainScenarios.technical}. How would you design client-side state, form validation, and retry UX cleanly?`,
        sampleAnswer: `I would validate payload constraints upfront, generate an idempotent request key for safe retries, show clear inline loading/error feedback instead of silent failures, and reconcile server state via React Query cache invalidation.`,
        focusTip: 'Explain state synchronization, error boundaries, and graceful fallback states.',
      },
      {
        question: `How do you structure reusable UI components and WCAG accessibility using ${secondSkill} across squads shipping ${productArea} at ${params.company}?`,
        sampleAnswer: `I separate headless state logic from design tokens, enforce semantic HTML + keyboard/ARIA support, and cover key flows with automated component tests so teams move fast without visual or accessibility regressions.`,
        focusTip: 'Highlight design-system consistency, accessibility, and regression safety.',
      },
      {
        question: `Suppose a live ${productArea} screen at ${params.company} feels sluggish during rapid filtering or table scrolling. How do you profile and fix it?`,
        sampleAnswer: `I record React/Chrome Performance flamegraphs to spot wasted re-renders or layout thrashing, virtualize large lists, debounce search inputs, and stabilize callback/props references before verifying frame timings.`,
        focusTip: 'Walk through profiling first rather than guessing premature memoization.',
      },
      {
        question: `How do you secure authentication tokens, protect against XSS/CSRF, and sanitize third-party data on ${params.company}’s web apps?`,
        sampleAnswer: `Use HttpOnly SameSite cookies for session tokens, avoid unsafe raw HTML injection (sanitize if ever needed), enforce strict Content Security Policy headers, and validate API error states safely.`,
        focusTip: 'Security basics on frontend are heavily tested in product company rounds.',
      },
      {
        question: `Walk through how you debug a production-only browser crash or API CORS/network failure impacting ${secondProduct} users at ${params.company}.`,
        sampleAnswer: `I check structured Sentry stack traces with release source maps, inspect exact network headers/status codes, reproduce across browsers/viewports, isolate state edge cases, and ship a guarded fix with monitoring.`,
        focusTip: 'Show calm production debugging discipline.',
      },
      {
        question: `How do you coordinate API schema changes with backend engineers when evolving ${productArea} without breaking older cached clients?`,
        sampleAnswer: `Define versioned or backward-compatible additive DTOs upfront, guard optional fields defensively on the UI, and coordinate feature flags so staged rollouts never fail mid-deployment.`,
        focusTip: 'Emphasize defensive UI typing and staged rollouts.',
      },
      {
        question: `How do you decide which tests belong in fast unit tests vs component tests vs Playwright E2E flows for ${params.roleTitle} work at ${params.company}?`,
        sampleAnswer: `Use unit tests for pure formatters/utilities, component tests for complex UI state, and focused Playwright E2E tests for revenue-critical paths (login, search, checkout/submission).`,
        focusTip: 'Demonstrate practical testing ROI.',
      },
      {
        question: `If asked to build an offline-tolerant or flaky-network draft workflow with ${thirdSkill} at ${params.company}, what browser primitives would you choose?`,
        sampleAnswer: `Persist unsaved draft state with optimistic indicators in IndexedDB/localStorage with versioning, listen to online/offline events, and flush queued changes with conflict checks on reconnect.`,
        focusTip: 'Explain real network resilience patterns.',
      },
    ];
  }

  if (track === 'backend') {
    return [
      {
        question: `${params.company} Scenario: ${params.intel.domainScenarios.technical}. How would you handle this cleanly using ${topSkill} and your database layer?`,
        sampleAnswer: `I would require client idempotency keys backed by a unique DB constraint, wrap state transitions inside atomic database transactions, bound upstream calls with strict timeouts, and route async retries through a queue.`,
        focusTip: `Use real backend terms: transactions, idempotency, indexing, and failure isolation for ${params.company}.`,
      },
      {
        question: `${params.intel.domainScenarios.architecture}. Propose the database schema, indexing, and caching strategy for this ${params.roundName || 'round'}.`,
        sampleAnswer: `I would normalize core transactional records in PostgreSQL/SQL with targeted composite indexes on hot filter keys, add Redis caching with explicit write-invalidation on hot reads, and decouple async workers via queues.`,
        focusTip: 'Discuss read vs write paths, consistency vs latency, and scaling bottlenecks.',
      },
      {
        question: `When an upstream service or third-party gateway slows down during peak traffic at ${params.company}, how do you prevent cascading failures using ${secondSkill}?`,
        sampleAnswer: `Apply per-dependency timeouts, connection-pool limits, circuit breakers, exponential backoff with jitter, and correlation IDs in structured logs so degraded partners never exhaust worker threads.`,
        focusTip: 'Show production resilience mindset: timeouts, jitter, circuit breaking.',
      },
      {
        question: `How would you investigate and optimize a slow SQL query hitting a multi-million-row table powering ${productArea} at ${params.company}?`,
        sampleAnswer: `Run EXPLAIN ANALYZE to spot sequential scans or nested loops, check cardinality & composite index column order, eliminate N+1 application loops, and use keyset pagination instead of deep OFFSET queries.`,
        focusTip: 'Mention EXPLAIN ANALYZE, keyset pagination, and N+1 elimination.',
      },
      {
        question: `In a distributed system at ${params.company}, how do you ensure an update to the DB and an emitted event/webhook stay consistent (Outbox pattern)?`,
        sampleAnswer: `Write the domain record and an outbox event row inside the same local DB transaction, then have a worker publish pending outbox events with at-least-once delivery and idempotent consumers.`,
        focusTip: 'Classic fintech/SaaS distributed consistency question.',
      },
      {
        question: `How do you design API rate limiting, RBAC authorization, and input validation cleanly for public and internal endpoints at ${params.company}?`,
        sampleAnswer: `Validate schemas strictly at the edge (e.g., Zod/DTOs), enforce server-derived userId/tenantId ownership checks on every query (never trusting client IDs), and apply tiered Redis sliding-window rate limits.`,
        focusTip: 'Highlight zero-trust IDOR/BOLA prevention and edge validation.',
      },
      {
        question: `Explain how you manage background queues, dead-letter jobs, and graceful server shutdowns so zero tasks get dropped during deploys at ${params.company}.`,
        sampleAnswer: `Intercept SIGTERM/SIGINT, stop accepting new HTTP/queue work, let in-flight jobs finish within a grace period, track idempotent processed markers, and route repeated failures to a monitored dead-letter queue.`,
        focusTip: 'Connect graceful shutdown directly to zero-downtime CI/CD.',
      },
      {
        question: `How would you handle zero-downtime database schema migrations on high-traffic tables supporting ${secondProduct} at ${params.company}?`,
        sampleAnswer: `Follow expand-and-contract migrations: add nullable columns or new tables first, backfill asynchronously in small batches, switch application reads/writes, and only remove legacy columns after verifying zero dependencies.`,
        focusTip: 'Show safe production migration discipline.',
      },
      {
        question: `What logging, metrics, and health checks would you instrument with ${thirdSkill} before signing off a critical ${params.roleTitle} release at ${params.company}?`,
        sampleAnswer: `Track RED metrics (Rate, Errors, p95/p99 Duration), DB connection-pool saturation, queue lag, structured JSON logs with request IDs, and shallow/deep readiness endpoints.`,
        focusTip: 'Quantify observability with p95/p99 latency and error budgets.',
      },
    ];
  }

  if (track === 'data') {
    return [
      {
        question: `Working with ${params.company}’s ${productArea} (${params.intel.industry}), what core KPIs and SQL pipeline would you design using ${topSkill}?`,
        sampleAnswer: `I would define North Star & guardrail metrics (conversion, retention cohorts, SLA breach rate, unit cost), backed by deduplicated event tables, partitioned daily rollups, and automated freshness checks.`,
        focusTip: `Tie metrics directly to ${params.company}’s revenue and reliability drivers.`,
      },
      {
        question: `Scenario at ${params.company}: ${params.intel.domainScenarios.technical}. Walk through your exact root-cause investigation steps.`,
        sampleAnswer: `Check telemetry completeness and pipeline lag first, slice anomalies by platform/city/cohort/release version, verify denominator changes, and rule out instrumentation bugs before recommending product action.`,
        focusTip: 'Structured funnel decomposition beats guessing.',
      },
      {
        question: `How do you optimize heavy analytical joins and window functions in ${secondSkill} so ${params.company}’s daily reports meet SLAs?`,
        sampleAnswer: `Partition and cluster large fact tables on event date + entity keys, filter early before joins, materialize incremental daily aggregates, and verify query plans to avoid memory spills.`,
        focusTip: 'Show mastery of partitioning, pre-aggregation, and window-function cost.',
      },
      {
        question: `How would you design and evaluate an A/B experiment for a new feature on ${productArea} at ${params.company}?`,
        sampleAnswer: `Define primary + guardrail metrics upfront, compute minimum sample size and runtime to cover weekly seasonality, check randomization balance (SRM), and watch novelty/network spillover effects.`,
        focusTip: 'Mention Sample Ratio Mismatch (SRM) and guardrail metrics.',
      },
      {
        question: `When two stakeholder dashboards at ${params.company} show conflicting numbers for the same metric, how do you reconcile them?`,
        sampleAnswer: `Trace lineage back to source tables, compare timezone/date boundaries, deduplication rules, filter definitions (e.g., gross vs net), and establish one governed metric layer.`,
        focusTip: 'Shows business rigor and data governance.',
      },
      {
        question: `How do you handle missing values, duplicate events, and late-arriving records in ${thirdSkill} pipelines at ${params.company}?`,
        sampleAnswer: `Enforce idempotent upserts on unique event IDs with watermark windows for late data, validate schema contracts at ingestion, and quarantine malformed rows for replay.`,
        focusTip: 'Highlight data quality guarantees.',
      },
      {
        question: `Explain precision vs recall trade-offs when building a fraud, churn, or anomaly model relevant to ${params.company} (${params.intel.industry}).`,
        sampleAnswer: `Choose thresholds based on asymmetric business cost: blocking valid transactions hurts revenue (false positives), while missing real fraud/churn costs direct losses (false negatives). Calibrate with PR-AUC and cost matrices.`,
        focusTip: 'Connect model evaluation to financial/user cost.',
      },
      {
        question: `How do you communicate complex statistical insights to non-technical ${params.company} leadership so they act quickly?`,
        sampleAnswer: `Lead with the single clearest takeaway and financial/user impact in plain English, show one clean chart with confidence bounds, and propose 1–2 concrete next decisions.`,
        focusTip: 'Clarity and executive storytelling matter deeply in data rounds.',
      },
    ];
  }

  if (track === 'business' || track === 'product') {
    return [
      {
        question: `Thinking about ${params.company} (${params.intel.industry}) and ${productArea}: ${params.intel.domainScenarios.roleChallenge}. How would you diagnose and fix it?`,
        sampleAnswer: `At ${params.company}, I would quantify where customers or internal teams lose time/revenue, audit SLA bottlenecks across teams, resolve the top root cause with clear checklists/automation, and measure weekly improvement.`,
        focusTip: `Reference ${params.company}’s real domain (${params.intel.industry}) and concrete KPIs.`,
      },
      {
        question: `For ${params.company}’s ${params.roleTitle} role (${params.roundName || 'Core Round'}), how do you maintain 99%+ accuracy in records, compliance, or billing using ${topSkill}?`,
        sampleAnswer: `Standardize pre-submission validation templates, run automated cross-checks/reconciliations at checkpoints, escalate discrepancies early with clear evidence, and maintain clean audit trails.`,
        focusTip: 'Emphasize precision, reconciliation, and auditability.',
      },
      {
        question: `Walk through a messy cross-team workflow you streamlined with ${secondSkill}. How would you scale that playbook at ${params.company}?`,
        sampleAnswer: `I mapped every handoff delay, defined explicit owners and SLAs, eliminated duplicate manual steps, and cut turnaround time measurably—directly transferable to ${params.company}’s fast-paced teams.`,
        focusTip: 'Quantify turnaround improvement or error drop clearly.',
      },
      {
        question: `Suppose an urgent escalation arrives from a high-value client or partner at ${params.company} while two regular deadlines are due. How do you triage?`,
        sampleAnswer: `Assess revenue/compliance impact immediately, acknowledge the client with a realistic investigation ETA, isolate whether the issue affects multiple accounts, resolve or contain it fast, and update stakeholders transparently.`,
        focusTip: 'Demonstrate calm prioritization under SLA pressure.',
      },
      {
        question: `How would you prioritize features or process improvements for ${secondProduct} when engineering/ops bandwidth at ${params.company} is limited?`,
        sampleAnswer: `Score initiatives by user reach, business impact, urgency/compliance risk, and execution effort; say no clearly to low-leverage requests with transparent data.`,
        focusTip: 'Show structured prioritization (RICE / impact vs effort).',
      },
      {
        question: `What 3 weekly metrics would you track on a personal dashboard as ${params.roleTitle} at ${params.company}, and what red flag triggers immediate action?`,
        sampleAnswer: `Track volume throughput, first-time accuracy/rework rate, and average resolution SLA; any sustained >10% SLA drift triggers a root-cause audit with upstream partners.`,
        focusTip: 'Metric-driven ownership stands out in business/product rounds.',
      },
      {
        question: `How do you use ${thirdSkill} and structured reporting to spot anomalies or missed revenue/cost leakages early?`,
        sampleAnswer: `Build pivot/exception checks comparing expected vs actual payouts/invoices/tickets weekly so small variances get caught before month-end close.`,
        focusTip: 'Highlight proactive anomaly checks.',
      },
      {
        question: `Give an example where you noticed a recurring customer pain point at work and proactively solved the root cause instead of patching symptoms.`,
        sampleAnswer: `Analyzed top repeat support escalations, updated documentation and intake validation rules upstream, and cut repeat tickets cleanly within two weeks.`,
        focusTip: 'Shows customer obsession and root-cause thinking.',
      },
    ];
  }

  return [
    {
      question: `${params.company} Context (${params.intel.industry}): ${params.intel.domainScenarios.technical}. How would you use ${topSkill} to build a reliable solution?`,
      sampleAnswer: `At ${params.company}, I would combine strict input validation, idempotent state updates, structured error handling in ${topSkill}, and automated regression tests covering boundary and concurrency cases.`,
      focusTip: `Tailor implementation details to ${params.company}’s ${productArea} reliability needs.`,
    },
    {
      question: `${params.intel.domainScenarios.architecture}. How do you balance delivery speed, clean modularity, and scale at ${params.company}?`,
      sampleAnswer: `Start with modular boundaries and properly indexed SQL storage so teams ship quickly now, while keeping read hot-paths cacheable and heavy background tasks queued as ${params.company} grows.`,
      focusTip: 'Avoid over-engineering early while proving you understand scale bottlenecks.',
    },
    {
      question: `Describe a tough production bug or performance bottleneck you solved using ${secondSkill}, and what safeguards you’d add at ${params.company}.`,
      sampleAnswer: `Traced request logs and metrics to isolate the root bottleneck, verified the fix under load, and added regression tests plus alerts on error rate and p95 latency.`,
      focusTip: 'Walk step-by-step: Symptoms -> Root Cause -> Fix -> Safeguards.',
    },
    {
      question: `How do you design clean APIs and database schemas for ${productArea} at ${params.company} so other engineers can maintain and extend them safely?`,
      sampleAnswer: `Use explicit DTO validation, predictable HTTP status codes and pagination, normalized tables with foreign keys, and clear separation of controller/service/repository layers.`,
      focusTip: 'Clean architecture and API ergonomics are core evaluation criteria.',
    },
    {
      question: `How would you enforce authentication, authorization, and data protection on sensitive user/merchant endpoints at ${params.company}?`,
      sampleAnswer: `Verify server-side session identity on every request, scope every DB query by authenticated owner/role, sanitize inputs, rate-limit sensitive actions, and never leak stack traces or secrets.`,
      focusTip: 'Highlight practical security checks (IDOR, input validation, least privilege).',
    },
    {
      question: `Suppose traffic to ${secondProduct} jumps 5x during a major launch or sale at ${params.company}. Where do systems usually break first, and how do you prepare?`,
      sampleAnswer: `DB connection pools, unindexed slow queries, and synchronous third-party calls saturate first. Load test early, cache hot reads, pool connections, and move non-critical work async.`,
      focusTip: 'Pinpoint exact bottlenecks instead of generic "add servers" answers.',
    },
    {
      question: `How do you approach code reviews and automated testing with ${thirdSkill} when shipping tightly scoped features at ${params.company}?`,
      sampleAnswer: `Focus reviews on correctness, edge cases, security boundaries, and readability; pair unit tests on core logic with integration tests on critical endpoints.`,
      focusTip: 'Show pragmatic engineering craftsmanship.',
    },
    {
      question: `What metrics and operational runbooks would you put in place right after deploying a major ${params.roleTitle} feature at ${params.company}?`,
      sampleAnswer: `Monitor 4xx/5xx rates, p95 latency, queue depth, and business conversion funnels with clear rollback steps if error budgets spike.`,
      focusTip: 'Connect monitoring to safe releases and fast recovery.',
    },
    {
      question: `If you inherit a legacy module powering ${productArea} with minimal tests and frequent regressions at ${params.company}, how do you stabilize it safely?`,
      sampleAnswer: `Add characterization tests around current critical behavior first, instrument structured logging, extract pure business rules step-by-step, and refactor behind feature flags.`,
      focusTip: 'Demonstrates safe, disciplined refactoring.',
    },
  ];
}

function buildInterviewPrepFallback(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
  intel: CompanyIntelligence;
}): InterviewPrepResult {
  const productArea = params.intel.productsOrFocus[0] || params.intel.industry;
  const secondProduct = params.intel.productsOrFocus[1] || params.intel.industry;
  const focusBullets = params.intel.interviewFocus.slice(0, 2).join(' and ');

  return {
    hrQuestions: [
      {
        question: `Why ${params.company}, and what specifically excites you about joining the ${params.roleTitle} team (${params.intel.headquarters})?`,
        sampleAnswer: `${params.company} stands out in ${params.intel.industry} because of its scale on ${productArea}. With my experience in ${params.skills.slice(0, 3).join(', ') || params.roleTitle}, I’m excited to contribute directly to ${params.intel.domainScenarios.roleChallenge.toLowerCase()}.`,
        focusTip: `Show genuine research into ${params.company} (${productArea}) instead of a copy-paste answer.`,
      },
      {
        question: `${params.company} values ${params.intel.domainScenarios.cultureNote.toLowerCase()}. Share a real situation where you proved this under pressure.`,
        sampleAnswer: 'During a critical sprint blockage, I aligned engineering and stakeholders around the highest-impact fix, took end-to-end ownership of debugging, and shipped on schedule with clear communication.',
        focusTip: `Use STAR (Situation, Task, Action, Result) aligned with ${params.company}’s values.`,
      },
      {
        question: 'Tell me about a time you made a mistake or shipped an issue—how did you handle accountability and fix it?',
        sampleAnswer: 'I owned the mistake immediately, communicated impact and mitigation clearly to stakeholders, shipped a clean fix with regression safeguards, and documented checklist steps so it never repeated.',
        focusTip: 'Never blame teammates; highlight ownership and prevention.',
      },
      {
        question: 'Describe a disagreement with a senior teammate or manager and how you resolved it constructively.',
        sampleAnswer: 'I brought concrete data and small prototypes comparing both options objectively, focused on user and timeline impact rather than ego, and aligned cleanly behind the agreed direction.',
        focusTip: 'Show data-backed persuasion and team-first collaboration.',
      },
      {
        question: `What makes you a stronger fit for ${params.roleTitle} at ${params.company} compared to other candidates?`,
        sampleAnswer: `A mix of hands-on skills in ${params.skills.slice(0, 3).join(', ') || params.roleTitle}, fast debugging/execution habits, and genuine curiosity about ${params.company}’s ${productArea} challenges.`,
        focusTip: 'Back up every claim with a concrete past achievement.',
      },
      {
        question: 'How do you keep learning when requirements or tools change mid-project?',
        sampleAnswer: 'I read official docs first, build small isolated proofs-of-concept before changing production code, ask sharp questions early, and share notes with teammates.',
        focusTip: 'Shows adaptability and growth mindset.',
      },
      {
        question: 'Tell me about a project you are proudest of—what was your exact individual contribution and measurable impact?',
        sampleAnswer: 'Highlight problem complexity, architecture/process choices you personally owned, obstacles overcome, and clear metrics (speed, accuracy, or users impacted).',
        focusTip: 'Always use "I built/designed" rather than vague "we did" for your contribution.',
      },
      {
        question: `Where do you see your career growing in the next 2–3 years inside a company like ${params.company}?`,
        sampleAnswer: `Mastering ${params.roleTitle} execution deeply at ${params.company}, taking broader ownership over core ${secondProduct} outcomes, and mentoring junior teammates as complexity scales.`,
        focusTip: 'Align personal growth directly with company scale and impact.',
      },
    ],
    technicalQuestions: buildRoleSpecificTechnicalQuestions(params),
    roleQuestions: [
      {
        question: `If you clear this ${params.roundName || 'interview'} and join ${params.company} as ${params.roleTitle}, what will your 30-60-90 day plan look like around ${productArea}?`,
        sampleAnswer: `Days 1–30: understand ${params.company}’s ${productArea} architecture, workflows, and team conventions while shipping small wins. Days 31–60: own core deliverables cleanly. Days 61–90: improve reliability, speed, or process metrics measurably.`,
        focusTip: `Reference ${productArea} and ${focusBullets} to sound ready from day one.`,
      },
      {
        question: `${params.company} interviews emphasize ${params.intel.interviewFocus[0] || 'practical ownership'}. How do you prioritize trade-offs when multiple urgent items compete?`,
        sampleAnswer: 'Rank tasks by user/revenue blast radius, compliance/SLA urgency, and blocking dependencies; communicate realistic ETAs upfront and close top risks first.',
        focusTip: `Address ${params.company}’s focus area (${params.intel.interviewFocus[0] || 'ownership'}) directly.`,
      },
      {
        question: `Imagine ${productArea} at ${params.company} receives repeated complaints about slowness or friction. What role-specific plan would you pitch in week one?`,
        sampleAnswer: 'Gather telemetry + top 5 user pain patterns first, isolate quick high-impact wins vs deeper structural fixes, validate improvements with metrics, and report weekly.',
        focusTip: 'Show structured problem framing before jumping to solutions.',
      },
      {
        question: `How would you collaborate with product managers, QA, and cross-functional teams at ${params.company} to prevent unclear requirements from delaying releases?`,
        sampleAnswer: 'Clarify acceptance criteria, edge cases, and failure states before build kickoff; share small testable milestones early rather than big-bang handoffs.',
        focusTip: 'Highlights proactive cross-team communication.',
      },
      {
        question: `Suppose a high-priority deliverable in ${secondProduct} misses an estimate due to unexpected complexity. How do you handle it at ${params.company}?`,
        sampleAnswer: 'Flag scope risks immediately with revised options (MVP phase vs full scope), propose what can ship safely on time, and avoid hiding surprises until deadline day.',
        focusTip: 'Stakeholders value early, honest risk communication.',
      },
      {
        question: `What common mistakes do new hires in ${params.roleTitle} roles make during their first quarter at ${params.company}, and how will you avoid them?`,
        sampleAnswer: 'Shipping changes without understanding upstream/downstream impact or staying silent when blocked. I actively review conventions, ask structured questions early, and validate impact thoroughly.',
        focusTip: 'Shows maturity and self-awareness.',
      },
      {
        question: `If you had to automate one repetitive manual bottleneck in a ${params.roleTitle} workflow at ${params.company}, how would you scope and measure it?`,
        sampleAnswer: 'Measure current weekly time cost and error frequency, automate the highest-volume deterministic step cleanly with safeguards/logs, and verify saved hours & accuracy post-launch.',
        focusTip: 'Connect automation to measurable ROI.',
      },
      {
        question: `At the end of this ${params.roundName || 'interview'} with ${params.company}, what smart questions would you ask the interviewer about ${productArea} or the team?`,
        sampleAnswer: `Ask: (1) What is the biggest technical/operational bottleneck on ${productArea} over the next 6 months? (2) What separates a top-performing ${params.roleTitle} at ${params.company} in their first 90 days?`,
        focusTip: 'Smart closing questions prove genuine interest in the company.',
      },
    ],
    companyInsight: toCompanyInsight(params.intel),
  };
}

function evaluateAnswerFallback(params: {
  question: string;
  userAnswer: string;
  roleTitle: string;
  company?: string;
}): AnswerEvaluationResult {
  const words = params.userAnswer.trim().split(/\s+/).filter(Boolean);
  const hasNumbers = /\d+/.test(params.userAnswer);
  const hasActionVerbs = /(built|led|designed|improved|implemented|solved|managed|created|optimized|delivered|reduced|automated)/i.test(
    params.userAnswer
  );
  const mentionsCompanyOrRole =
    (params.company && params.userAnswer.toLowerCase().includes(params.company.toLowerCase())) ||
    params.userAnswer.toLowerCase().includes(params.roleTitle.toLowerCase().split(' ')[0] || '');

  let score = 5;
  if (words.length >= 25) score += 1;
  if (words.length >= 50) score += 1;
  if (hasActionVerbs) score += 1;
  if (hasNumbers) score += 1;
  if (mentionsCompanyOrRole) score += 1;
  if (words.length < 12) score = Math.max(3, score - 2);

  const strengths: string[] = [];
  if (words.length >= 25) strengths.push('Good level of detail and structured explanation.');
  if (hasActionVerbs) strengths.push('Uses strong ownership and action-oriented phrasing.');
  if (hasNumbers) strengths.push('Includes helpful numbers or concrete specifics.');
  if (mentionsCompanyOrRole) strengths.push(`Connects directly to ${params.company || params.roleTitle} context.`);
  if (strengths.length === 0) strengths.push('Directly addresses the prompt with a clear starting point.');

  const improvements: string[] = [];
  if (words.length < 35) improvements.push('Expand your answer to 3–5 sentences using the STAR (Situation, Task, Action, Result) format.');
  if (!hasNumbers) improvements.push('Add a measurable metric or concrete outcome (e.g., time saved, % improvement, scale handled).');
  if (!hasActionVerbs) improvements.push('Highlight your personal contribution using strong action verbs (Built, Implemented, Optimized).');

  return {
    score: Math.min(10, Math.max(1, score)),
    strengths,
    improvements: improvements.length > 0 ? improvements : ['Keep practicing concise delivery and concrete trade-offs.'],
    betterAnswer: `For the ${params.roleTitle} role${params.company ? ` at ${params.company}` : ''}, structure your response using STAR: set the business/system context, explain the exact decision and trade-off you implemented, and close with a quantified impact (latency cut, error reduction, or user growth).`,
  };
}

/** Researches target company context and generates 8-9 company-tailored HR, technical, and role prep questions. */
export async function generateInterviewPrepWithAI(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
}): Promise<InterviewPrepResult> {
  const intel = await researchCompanyContext(params.company, params.roleTitle, params.roundName);

  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: interviewPrepSchema,
      prompt: [
        'You are an expert technical/career interview coach. Research & use the exact company context and live internet findings below so every question feels genuinely tailored to THAT specific company, product domain, role, and interview round (never generic).',
        `Company: ${intel.companyName} (Entered: ${params.company})`,
        `Location / HQ: ${intel.headquarters}`,
        `Industry: ${intel.industry}`,
        `Company Summary: ${intel.summary}`,
        `Products / Core Areas: ${intel.productsOrFocus.join(', ')}`,
        `Known Interview Style Focus: ${intel.interviewFocus.join(' | ')}`,
        intel.webInterviewSnippets.length > 0
          ? `Live Web Interview Findings:\n- ${intel.webInterviewSnippets.join('\n- ')}`
          : '',
        `Role Title: ${params.roleTitle}`,
        `Interview Round: ${params.roundName || 'General / Domain + HR'}`,
        `Candidate Skills: ${params.skills.join(', ') || 'General professional and domain skills'}`,
        'Generate 8 to 9 distinct, realistic questions in EACH of hrQuestions (8-9), technicalQuestions (8-9), and roleQuestions (8-9), each with a concise model sampleAnswer and practical focusTip.',
      ]
        .filter(Boolean)
        .join('\n'),
    });

    return {
      ...object,
      companyInsight: toCompanyInsight(intel),
    };
  } catch (err) {
    console.warn('AI interview prep unavailable; using researched company-aware generator:', err);
    return buildInterviewPrepFallback({ ...params, intel });
  }
}

/** Evaluates a candidate practice answer and returns a 1-10 score plus concrete feedback. */
export async function evaluateInterviewAnswerWithAI(params: {
  question: string;
  userAnswer: string;
  roleTitle: string;
  company?: string;
}): Promise<AnswerEvaluationResult> {
  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: answerEvaluationSchema,
      prompt: [
        'Evaluate the candidate interview answer objectively on a 1 to 10 scale.',
        'Highlight concrete strengths, specific improvements, and provide a concise stronger example answer.',
        `Role Title: ${params.roleTitle}`,
        params.company ? `Company: ${params.company}` : '',
        `Question: ${params.question}`,
        `Candidate Answer: ${params.userAnswer}`,
      ]
        .filter(Boolean)
        .join('\n'),
    });

    return object;
  } catch (err) {
    console.warn('AI answer evaluation unavailable; using deterministic evaluator:', err);
    return evaluateAnswerFallback(params);
  }
}
