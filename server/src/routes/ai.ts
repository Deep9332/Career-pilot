import { Router } from 'express';
import { z } from 'zod';
import {
  calculateSalaryAndOfferFlags,
  generateJobReadinessWithAI,
} from '../ai/career-tools.js';
import { prisma } from '../config/prisma.js';
import { polishEmailHandler } from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { emailPolishInputSchema } from '../services/application.service.js';
import { getCandidateMatchingContext, scoreJobAgainstCandidate } from '../services/job.service.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.post(
  '/email-polish',
  validateRequest({ body: emailPolishInputSchema }),
  polishEmailHandler
);

const jobReadinessInputSchema = z.object({
  jobId: z.string().min(1),
});

aiRouter.post(
  '/job-readiness',
  validateRequest({ body: jobReadinessInputSchema }),
  async (req, res, next) => {
    try {
      const { jobId } = req.body as z.infer<typeof jobReadinessInputSchema>;
      const [job, user, profile, context] = await Promise.all([
        prisma.job.findUniqueOrThrow({ where: { id: jobId } }),
        prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { name: true } }),
        prisma.profile.findUnique({ where: { userId: req.user!.id }, select: { headline: true } }),
        getCandidateMatchingContext(req.user!.id),
      ]);

      const score = scoreJobAgainstCandidate(
        {
          title: job.title,
          location: job.location,
          description: job.description,
          requiredSkills: job.requiredSkills,
        },
        context
      );

      const matchedSet = new Set(score.matchedSkills.map((s) => s.toLowerCase()));
      const missingSkills = job.requiredSkills.filter((s) => !matchedSet.has(s.toLowerCase()));

      const readiness = await generateJobReadinessWithAI({
        candidateName: user.name,
        headline: profile?.headline,
        candidateSkills: context.candidateSkills,
        jobTitle: job.title,
        company: job.company,
        requiredSkills: job.requiredSkills,
        matchedSkills: score.matchedSkills,
        missingSkills,
        matchScore: score.skillMatchScore,
      });

      res.json({ readiness });
    } catch (err) {
      next(err);
    }
  }
);

const salaryInputSchema = z.object({
  annualCtcLpa: z.coerce.number().min(1).max(500),
  variablePercent: z.coerce.number().min(0).max(60).default(10),
  pfMode: z.enum(['capped_1800', 'basic_12']).default('capped_1800'),
  noticePeriodDays: z.coerce.number().int().min(0).max(180).default(30),
  company: z.string().max(120).optional(),
  roleTitle: z.string().max(120).optional(),
  targetCtcLpa: z.coerce.number().min(1).max(500).optional(),
  offerText: z.string().max(8000).optional(),
});

aiRouter.post(
  '/salary-negotiation',
  validateRequest({ body: salaryInputSchema }),
  (req, res) => {
    const result = calculateSalaryAndOfferFlags(req.body as z.infer<typeof salaryInputSchema>);
    res.json({ result });
  }
);
