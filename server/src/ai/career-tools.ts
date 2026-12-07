import { generateObject } from 'ai';
import { z } from 'zod';
import { getAiModel } from './client.js';

export const jobReadinessSchema = z.object({
  readinessLevel: z.enum(['STRONG_FIT', 'FIX_GAPS_FIRST', 'STRETCH_ROLE']),
  readinessScore: z.number().int().min(0).max(100),
  verdict: z.string(),
  resumeBullets: z.array(z.string()).min(2).max(4),
  referralDm: z.string(),
  hrColdEmail: z.object({
    subject: z.string(),
    body: z.string(),
  }),
  followUpMessage: z.string(),
});

export type JobReadinessResult = z.infer<typeof jobReadinessSchema>;

export interface SalaryBreakdownResult {
  annualCtcInr: number;
  fixedAnnualInr: number;
  variableAnnualInr: number;
  monthlyGrossInr: number;
  monthlyBasicInr: number;
  monthlyHraInr: number;
  monthlySpecialAllowanceInr: number;
  monthlyEmployeePfInr: number;
  monthlyEmployerPfInr: number;
  monthlyProfessionalTaxInr: number;
  estimatedMonthlyTaxInr: number;
  estimatedMonthlyInHandInr: number;
  takeHomePercent: number;
  redFlags: Array<{ severity: 'HIGH' | 'MEDIUM' | 'LOW'; title: string; detail: string }>;
  negotiationScript: {
    subject: string;
    emailBody: string;
    callPoints: string[];
  };
}

/** Unique Feature #1: Pre-Apply Readiness Check + Copy-Paste Resume Bullets + HR Referral/Cold DM Pack. */
export async function generateJobReadinessWithAI(params: {
  candidateName: string;
  headline?: string | null;
  candidateSkills: string[];
  jobTitle: string;
  company: string;
  requiredSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  matchScore: number;
}): Promise<JobReadinessResult> {
  const readinessLevel: JobReadinessResult['readinessLevel'] =
    params.matchScore >= 70
      ? 'STRONG_FIT'
      : params.matchScore >= 40
        ? 'FIX_GAPS_FIRST'
        : 'STRETCH_ROLE';

  const topMatched = params.matchedSkills.slice(0, 3);
  const topMissing = params.missingSkills.slice(0, 3);

  const fallbackBullets = [
    topMissing[0]
      ? `Applied ${topMissing[0]} alongside ${topMatched[0] || 'core tools'} in a production-style module to improve reliability, validation, and delivery speed.`
      : `Delivered end-to-end ${params.jobTitle} workflows using ${topMatched.join(', ') || 'modern tools'}, reducing manual rework and improving response speed.`,
    `Built and tested scalable features aligned with ${params.company}'s stack (${params.requiredSkills.slice(0, 4).join(', ') || params.jobTitle}) with clean documentation and automated checks.`,
    topMissing[1]
      ? `Implemented automated monitoring, edge-case handling, and integration workflows incorporating ${topMissing[1]} best practices.`
      : `Collaborated across cross-functional sprints to ship user-facing improvements cleanly on schedule.`,
  ];

  const fallbackResult: JobReadinessResult = {
    readinessLevel,
    readinessScore: params.matchScore,
    verdict:
      readinessLevel === 'STRONG_FIT'
        ? `Strong fit (${params.matchScore}%) — your profile aligns closely. Apply right away with the tailored bullets below.`
        : readinessLevel === 'FIX_GAPS_FIRST'
          ? `Moderate fit (${params.matchScore}%) — add 1–2 missing keywords (${topMissing.join(', ') || 'role terms'}) from below before applying to boost shortlist odds.`
          : `Stretch role (${params.matchScore}%) — tailor your resume highlights and send a concise referral/HR pitch alongside your application.`,
    resumeBullets: fallbackBullets,
    referralDm: `Hi [Name], I noticed ${params.company} is hiring for ${params.jobTitle}. With hands-on experience in ${topMatched.join(', ') || params.candidateSkills.slice(0, 3).join(', ') || 'this domain'}, I’d really appreciate a quick referral or guidance if you think my profile aligns. Happy to share my resume!`,
    hrColdEmail: {
      subject: `Application for ${params.jobTitle} — ${params.candidateName} (${topMatched.slice(0, 2).join(' & ') || 'Ready to Contribute'})`,
      body: `Hi Hiring Team at ${params.company},\n\nI applied for the ${params.jobTitle} opening and wanted to share a brief note. My background in ${params.candidateSkills.slice(0, 4).join(', ') || params.headline || params.jobTitle} aligns directly with your core requirements.\n\nI’d welcome an opportunity to discuss how I can contribute quickly to ${params.company}.\n\nBest regards,\n${params.candidateName}`,
    },
    followUpMessage: `Hi [Name], following up politely on my ${params.jobTitle} application at ${params.company} from 5 days ago. Looking forward to hearing if there are next steps!`,
  };

  try {
    const model = getAiModel();
    const { object } = await generateObject({
      model,
      schema: jobReadinessSchema,
      prompt: [
        'Generate a crisp Pre-Apply Readiness pack for a job seeker.',
        `Candidate: ${params.candidateName} (${params.headline || 'Candidate'})`,
        `Candidate Skills: ${params.candidateSkills.join(', ') || 'General'}`,
        `Target Job: ${params.jobTitle} at ${params.company}`,
        `Match Score: ${params.matchScore}% (${readinessLevel})`,
        `Matched Skills: ${params.matchedSkills.join(', ') || 'None'}`,
        `Missing Skills: ${params.missingSkills.join(', ') || 'None'}`,
        'Return 3 realistic resumeBullets (without inventing false company metrics), a short LinkedIn referralDm, an hrColdEmail, and a 5-day followUpMessage.',
      ].join('\n'),
    });

    return object;
  } catch {
    return fallbackResult;
  }
}

/** Computes India FY 2025-26 New Tax Regime approximate annual tax after ₹75,000 standard deduction. */
function estimateAnnualIndiaTax(taxableGrossAnnual: number): number {
  const netTaxable = Math.max(0, taxableGrossAnnual - 75_000);
  // Section 87A rebate up to ₹12L taxable income under FY25-26 New Regime
  if (netTaxable <= 1_200_000) return 0;

  let tax = 0;
  const slabs: Array<[number, number, number]> = [
    [400_000, 800_000, 0.05],
    [800_000, 1_200_000, 0.1],
    [1_200_000, 1_600_000, 0.15],
    [1_600_000, 2_000_000, 0.2],
    [2_000_000, 2_400_000, 0.25],
    [2_400_000, Infinity, 0.3],
  ];

  for (const [low, high, rate] of slabs) {
    if (netTaxable > low) {
      tax += (Math.min(netTaxable, high) - low) * rate;
    }
  }

  return Math.round(tax * 1.04); // 4% Health & Education Cess
}

/** Unique Feature #2: In-Hand Salary Calculator, Offer Red-Flag Scanner & Polite HR Negotiation Script. */
export function calculateSalaryAndOfferFlags(params: {
  annualCtcLpa: number;
  variablePercent: number;
  pfMode: 'capped_1800' | 'basic_12';
  noticePeriodDays: number;
  company?: string;
  roleTitle?: string;
  targetCtcLpa?: number;
  offerText?: string;
}): SalaryBreakdownResult {
  const annualCtcInr = Math.round(params.annualCtcLpa * 100_000);
  const variableAnnualInr = Math.round(annualCtcInr * (params.variablePercent / 100));
  const fixedAnnualInr = Math.max(0, annualCtcInr - variableAnnualInr);

  // Typical Indian CTC structure: Basic = 40% of fixed, HRA = 50% of Basic (20% of fixed)
  const monthlyFixed = fixedAnnualInr / 12;
  const monthlyBasicInr = Math.round(monthlyFixed * 0.4);
  const monthlyHraInr = Math.round(monthlyBasicInr * 0.5);

  const rawBasicPf = Math.round(monthlyBasicInr * 0.12);
  const monthlyEmployerPfInr = params.pfMode === 'capped_1800' ? Math.min(1800, rawBasicPf) : rawBasicPf;
  const monthlyEmployeePfInr = monthlyEmployerPfInr;

  const monthlyGrossInr = Math.max(0, Math.round(monthlyFixed - monthlyEmployerPfInr));
  const monthlySpecialAllowanceInr = Math.max(0, monthlyGrossInr - monthlyBasicInr - monthlyHraInr);
  const monthlyProfessionalTaxInr = monthlyGrossInr >= 15_000 ? 200 : 0;

  const annualGrossForTax = Math.max(0, fixedAnnualInr - monthlyEmployerPfInr * 12);
  const estimatedMonthlyTaxInr = Math.round(estimateAnnualIndiaTax(annualGrossForTax) / 12);

  const estimatedMonthlyInHandInr = Math.max(
    0,
    monthlyGrossInr - monthlyEmployeePfInr - monthlyProfessionalTaxInr - estimatedMonthlyTaxInr
  );
  const takeHomePercent =
    annualCtcInr > 0 ? Math.round(((estimatedMonthlyInHandInr * 12) / annualCtcInr) * 100) : 0;

  const redFlags: SalaryBreakdownResult['redFlags'] = [];
  if (params.variablePercent >= 20) {
    redFlags.push({
      severity: 'HIGH',
      title: `High Variable Pay (${params.variablePercent}%)`,
      detail: 'Over 20% variable pay artificially inflates CTC; ask what percentage was actually paid out last year.',
    });
  } else if (params.variablePercent >= 12) {
    redFlags.push({
      severity: 'MEDIUM',
      title: `Performance Variable Component (${params.variablePercent}%)`,
      detail: 'Confirm whether variable payout is quarterly or annual and pro-rated in the first year.',
    });
  }

  if (params.noticePeriodDays >= 90) {
    redFlags.push({
      severity: 'HIGH',
      title: `Long Notice Period (${params.noticePeriodDays} days)`,
      detail: 'A 90-day notice period makes future job switches harder; check if buyout option is mentioned.',
    });
  }

  if (params.pfMode === 'basic_12' && monthlyEmployerPfInr > 1800) {
    redFlags.push({
      severity: 'LOW',
      title: 'Uncapped 12% PF Deduction',
      detail: `Employer + Employee PF reduces monthly cash in-hand by ₹${(monthlyEmployeePfInr * 2).toLocaleString('en-IN')}/mo.`,
    });
  }

  const text = (params.offerText || '').toLowerCase();
  if (/(bond|clawback|liquidated damages|training cost|recover.*months)/i.test(text)) {
    redFlags.push({
      severity: 'HIGH',
      title: 'Service Bond / Clawback Clause Detected',
      detail: 'Offer text appears to reference a lock-in bond or recovery penalty on early exit. Read terms carefully before signing.',
    });
  }
  if (/(non-compete|non compete|restraint.*months)/i.test(text)) {
    redFlags.push({
      severity: 'MEDIUM',
      title: 'Broad Non-Compete Restriction',
      detail: 'Clarify exact scope/duration so future career moves in your domain are not unfairly restricted.',
    });
  }
  if (redFlags.length === 0) {
    redFlags.push({
      severity: 'LOW',
      title: 'Clean Compensation Structure',
      detail: 'No major structural red flags detected in notice period, variable split, or pasted clauses.',
    });
  }

  const targetLpa =
    params.targetCtcLpa && params.targetCtcLpa > params.annualCtcLpa
      ? params.targetCtcLpa
      : Number((params.annualCtcLpa * 1.15).toFixed(1));
  const companyLabel = params.company?.trim() || '[Company Name]';
  const roleLabel = params.roleTitle?.trim() || '[Role Title]';

  return {
    annualCtcInr,
    fixedAnnualInr,
    variableAnnualInr,
    monthlyGrossInr,
    monthlyBasicInr,
    monthlyHraInr,
    monthlySpecialAllowanceInr,
    monthlyEmployeePfInr,
    monthlyEmployerPfInr,
    monthlyProfessionalTaxInr,
    estimatedMonthlyTaxInr,
    estimatedMonthlyInHandInr,
    takeHomePercent,
    redFlags,
    negotiationScript: {
      subject: `Discussion on ${roleLabel} Offer Compensation — ${companyLabel}`,
      emailBody: `Hi [HR Name],\n\nThank you very much for extending the offer for the ${roleLabel} role at ${companyLabel}. I’m genuinely excited about joining the team and contributing to your upcoming projects.\n\nAfter reviewing the fixed vs variable breakup (currently ₹${params.annualCtcLpa} LPA CTC, est. ₹${estimatedMonthlyInHandInr.toLocaleString('en-IN')}/month in-hand), given my hands-on skills and market benchmarks for this role, I would appreciate it if we could revise the fixed base closer to ₹${targetLpa} LPA.\n\nI’m very keen to join ${companyLabel} and sign right away once we align on this.\n\nWarm regards,\n[Your Name]`,
      callPoints: [
        `Start with enthusiasm: thank HR for the ${roleLabel} offer before mentioning numbers.`,
        `Anchor on FIXED component rather than total CTC (requesting ₹${targetLpa} LPA fixed/total).`,
        `Keep it collaborative: "Is there room to move the fixed base slightly so I can accept immediately?"`,
      ],
    },
  };
}
