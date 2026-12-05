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
  industry: z.string(),
  summary: z.string(),
  interviewFocus: z.array(z.string()),
  source: z.string(),
});

export const interviewPrepSchema = z.object({
  hrQuestions: z.array(questionItemSchema).min(2).max(5),
  technicalQuestions: z.array(questionItemSchema).min(3).max(6),
  roleQuestions: z.array(questionItemSchema).min(2).max(5),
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
  const productArea = params.intel.productsOrFocus[0] || params.intel.industry;

  if (track === 'frontend') {
    return [
      {
        question: `For ${params.company}’s ${productArea}, how would you use ${topSkill} to keep page loads fast and interactions jitter-free even on slow mobile networks?`,
        sampleAnswer: `At ${params.company}, I would combine code splitting, memoized rendering, optimistic UI updates, API response caching, and asset compression in ${topSkill} while measuring Core Web Vitals (LCP/INP) on throttled 4G profiles.`,
        focusTip: `Connect ${topSkill} optimizations directly to user conversion and responsiveness on ${productArea}.`,
      },
      {
        question: `Scenario at ${params.company}: ${params.intel.domainScenarios.technical}. How would you design the client state, validation, and retry UX cleanly?`,
        sampleAnswer: `I would validate form & payload constraints upfront, generate a deterministic request key to make retries safe, show clear pending/error states instead of silent failures, and reconcile server state via cached query invalidation.`,
        focusTip: 'Explain state synchronization, error boundaries, and graceful fallback states.',
      },
      {
        question: `How do you structure reusable UI components and accessibility standards using ${secondSkill} when multiple squads ship features at ${params.company}?`,
        sampleAnswer: `I separate headless state logic from presentational tokens, enforce semantic HTML + keyboard/ARIA support, and cover critical flows with automated component/E2E checks so squads move quickly without visual regressions.`,
        focusTip: 'Highlight design-system consistency, accessibility, and automated regression safety.',
      },
    ];
  }

  if (track === 'backend') {
    return [
      {
        question: `${params.company} Scenario: ${params.intel.domainScenarios.technical}. Walk through how you would handle this cleanly in ${topSkill} and your database layer.`,
        sampleAnswer: `I would enforce idempotency keys, wrap critical state transitions inside atomic DB transactions with proper locking/unique constraints, keep external calls bounded with timeouts, and push slow retries to an asynchronous queue.`,
        focusTip: `Use real backend terms: transactions, idempotency, indexing, and failure isolation for ${params.company}.`,
      },
      {
        question: `${params.intel.domainScenarios.architecture}. What database schema, caching strategy, and API boundaries would you propose for this ${params.roleTitle} round?`,
        sampleAnswer: `I would keep the system of record normalized in SQL with targeted composite indexes, cache hot read paths with short TTL + explicit invalidation, and isolate high-throughput workloads behind bounded worker queues with metrics and dead-letter alerts.`,
        focusTip: 'Discuss read vs write paths, bottlenecks, and trade-offs explicitly.',
      },
      {
        question: `When an upstream service or third-party API degrades during peak load at ${params.company}, how do you protect latency and debug using ${secondSkill}?`,
        sampleAnswer: `I isolate external dependencies behind strict timeouts and circuit breakers, log correlation IDs with structured error codes, and serve safe degraded responses or queued retries so one dependency failure doesn’t cascade.`,
        focusTip: 'Show production observability mindset: correlation IDs, p95 latency, and circuit breaking.',
      },
    ];
  }

  if (track === 'data') {
    return [
      {
        question: `Working with ${params.company}’s ${productArea} (${params.intel.industry}), what key metrics and SQL/analytics pipeline would you build using ${topSkill}?`,
        sampleAnswer: `I would track funnel conversion, cohort retention, latency/SLA anomalies, and unit economics cleanly using deduplicated event schemas, partitioned SQL tables, and automated data-quality checks before dashboards refresh.`,
        focusTip: `Tie metrics directly to ${params.company}’s core business model (${params.intel.industry}).`,
      },
      {
        question: `Scenario at ${params.company}: ${params.intel.domainScenarios.technical}. How would you investigate sudden metric drops or noisy pipeline anomalies?`,
        sampleAnswer: `First I verify upstream ingestion completeness and schema drift, segment the drop by region/platform/user cohort, check recent product releases, and validate statistical significance before recommending action.`,
        focusTip: 'Demonstrate structured root-cause isolation instead of jumping to conclusions.',
      },
      {
        question: `How do you optimize slow analytical queries or feature pipelines in ${secondSkill} so business stakeholders get reliable numbers on time?`,
        sampleAnswer: `I inspect query execution plans, eliminate full-table scans with proper keys/partitioning, pre-aggregate heavy daily rollups, and validate output row counts against source controls.`,
        focusTip: 'Mention query profiling, indexing/partitioning, and automated data validation.',
      },
    ];
  }

  if (track === 'business' || track === 'product') {
    return [
      {
        question: `Thinking about ${params.company} (${params.intel.industry}) and ${productArea}: ${params.intel.domainScenarios.roleChallenge}. How would you diagnose and solve this step-by-step?`,
        sampleAnswer: `At ${params.company}, I would start by quantifying where users or accounts drop off, auditing operational SLAs and root causes with cross-functional teams, fixing the highest-impact bottleneck first, and tracking weekly metrics to verify recovery.`,
        focusTip: `Reference ${params.company}’s actual business domain (${params.intel.industry}) and concrete KPIs.`,
      },
      {
        question: `For ${params.company}’s ${params.roleTitle} role (${params.roundName || 'Core Round'}), how do you prevent billing/process errors, escalations, or compliance gaps using ${topSkill}?`,
        sampleAnswer: `I establish clear SOP checklists, reconcile records systematically at set checkpoints, flag edge cases early with audit trails, and automate repetitive validations so accuracy stays consistently high under deadline pressure.`,
        focusTip: 'Emphasize accuracy, auditability, and proactive exception handling.',
      },
      {
        question: `Walk through a complex cross-team workflow you improved using ${secondSkill}. How would you apply that approach at ${params.company}?`,
        sampleAnswer: `I mapped bottlenecks across stakeholders, standardized handoff templates and clear owners, cut turnaround time significantly, and documented metrics—an approach that maps cleanly to ${params.company}’s scale.`,
        focusTip: 'Quantify turnaround improvement or error reduction clearly.',
      },
    ];
  }

  return [
    {
      question: `${params.company} Context (${params.intel.industry}): ${params.intel.domainScenarios.technical}. How would you use ${topSkill} to design a reliable solution?`,
      sampleAnswer: `At ${params.company}, I would combine clean input validation, deterministic state updates, structured error handling in ${topSkill}, and automated test cases covering boundary and concurrency conditions.`,
      focusTip: `Tailor your implementation details to ${params.company}’s ${productArea} reliability needs.`,
    },
    {
      question: `${params.intel.domainScenarios.architecture}. How do you evaluate trade-offs between delivery speed, maintainability, and scale for ${params.company}?`,
      sampleAnswer: `I start with clean modular boundaries and indexed relational storage so we ship cleanly now, while keeping hot paths cacheable and heavy background tasks decoupled via queues as ${params.company} scales.`,
      focusTip: 'Avoid over-engineering early while proving you understand scale bottlenecks.',
    },
    {
      question: `Describe a tough production bug or architectural bottleneck you resolved with ${secondSkill}, and what monitoring you’d put in place at ${params.company}.`,
      sampleAnswer: `I traced logs and metrics to isolate the root bottleneck, verified the fix under load, and added regression tests plus alerts on error rate and p95 latency so teams catch regressions before users do.`,
      focusTip: 'Walk step-by-step: Symptoms -> Isolation -> Fix -> Prevention.',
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
  const focusBullets = params.intel.interviewFocus.slice(0, 2).join(' and ');

  return {
    hrQuestions: [
      {
        question: `Why ${params.company}, and what specifically excites you about joining our ${params.roleTitle} team in ${params.intel.industry}?`,
        sampleAnswer: `${params.company} stands out in ${params.intel.industry} because of its work on ${productArea}. With my background in ${params.skills.slice(0, 3).join(', ') || params.roleTitle}, I’m excited to contribute immediately to ${params.intel.domainScenarios.roleChallenge.toLowerCase()}.`,
        focusTip: `Show you researched ${params.company} (${productArea}) instead of giving a generic company answer.`,
      },
      {
        question: `${params.company} values ${params.intel.domainScenarios.cultureNote.toLowerCase()}. Tell me about a tough disagreement or high-pressure deadline where you demonstrated this.`,
        sampleAnswer: 'In a high-stakes sprint where requirements conflicted, I aligned stakeholders around measurable user impact, took ownership of the riskiest blocker, and delivered the milestone cleanly while keeping everyone updated.',
        focusTip: `Use STAR (Situation, Task, Action, Result) aligned with ${params.company}’s culture.`,
      },
    ],
    technicalQuestions: buildRoleSpecificTechnicalQuestions(params),
    roleQuestions: [
      {
        question: `If you clear this ${params.roundName || 'interview'} and join ${params.company} as ${params.roleTitle}, what will your 30-60-90 day plan look like around ${productArea}?`,
        sampleAnswer: `Days 1–30: understand ${params.company}’s ${productArea} architecture, workflows, and team conventions while shipping small wins. Days 31–60: own key deliverables and optimize bottlenecks. Days 61–90: drive measurable improvements across reliability and team velocity.`,
        focusTip: `Reference ${productArea} and ${focusBullets} to sound prepared from day one.`,
      },
      {
        question: `${params.company} interviews strongly test ${params.intel.interviewFocus[0] || 'practical ownership'}. How do you prioritize trade-offs when multiple urgent tasks compete in this ${params.roleTitle} role?`,
        sampleAnswer: 'I rank items by customer/revenue impact, compliance or SLA urgency, and downstream team dependencies, communicate clear ETAs upfront, and deliver the highest-leverage fixes without compromising core quality.',
        focusTip: `Directly address ${params.company}’s priority focus: ${params.intel.interviewFocus[0] || 'clarity and ownership'}.`,
      },
    ],
    companyInsight: {
      companyName: params.intel.companyName,
      industry: params.intel.industry,
      summary: params.intel.summary,
      interviewFocus: params.intel.interviewFocus,
      source: params.intel.source,
    },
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

/** Researches target company context and generates company-tailored HR, technical, and role prep questions. */
export async function generateInterviewPrepWithAI(params: {
  company: string;
  roleTitle: string;
  roundName?: string;
  skills: string[];
}): Promise<InterviewPrepResult> {
  const intel = await researchCompanyContext(params.company);

  try {
    const model = getAiModel();

    const { object } = await generateObject({
      model,
      schema: interviewPrepSchema,
      prompt: [
        'You are an expert technical/career interview coach. Research & use the exact company context below so every question feels genuinely tailored to THAT specific company, product domain, role, and interview round (never generic).',
        `Company: ${intel.companyName} (Entered: ${params.company})`,
        `Industry: ${intel.industry}`,
        `Company Summary: ${intel.summary}`,
        `Products / Core Areas: ${intel.productsOrFocus.join(', ')}`,
        `Known Interview Style Focus: ${intel.interviewFocus.join(' | ')}`,
        `Role Title: ${params.roleTitle}`,
        `Interview Round: ${params.roundName || 'General / Domain + HR'}`,
        `Candidate Skills: ${params.skills.join(', ') || 'General professional and domain skills'}`,
        'Return realistic company-specific hrQuestions, technicalQuestions, and roleQuestions with concise model sampleAnswers and practical focusTips.',
      ].join('\n'),
    });

    return {
      ...object,
      companyInsight: {
        companyName: intel.companyName,
        industry: intel.industry,
        summary: intel.summary,
        interviewFocus: intel.interviewFocus,
        source: intel.source,
      },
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
