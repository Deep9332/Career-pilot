import { describe, expect, it } from 'vitest';
import { calculateSalaryAndOfferFlags } from '../src/ai/career-tools.js';
import { stripHtml } from '../src/jobs/adapters/types.js';
import { AppError } from '../src/middleware/error.js';
import { createApplicationSchema } from '../src/services/application.service.js';
import { updateProfileSchema } from '../src/services/profile.service.js';
import { assertPdfMagicBytes } from '../src/utils/pdf.js';

describe('Security & Validation Utilities', () => {
  it('accepts valid %PDF- magic bytes and rejects spoofed files', () => {
    expect(() => assertPdfMagicBytes(Buffer.from('%PDF-1.4\n...'))).not.toThrow();
    expect(() => assertPdfMagicBytes(Buffer.from('<html>fake</html>'))).toThrow(AppError);
    expect(() => assertPdfMagicBytes(Buffer.from('abc'))).toThrow(AppError);
  });

  it('strips HTML tags and entities cleanly from job descriptions', () => {
    const cleaned = stripHtml('<p>React &amp; <strong>TypeScript</strong></p><script>alert(1)</script>');
    expect(cleaned).toBe('React & TypeScript');
  });

  it('validates application creation payloads and rejects invalid URLs', () => {
    const valid = createApplicationSchema.safeParse({
      company: 'Razorpay',
      roleTitle: 'Backend Engineer',
      status: 'INTERVIEW',
      applyUrl: 'https://razorpay.com/jobs',
    });
    expect(valid.success).toBe(true);

    const invalid = createApplicationSchema.safeParse({
      company: '',
      roleTitle: 'Dev',
      applyUrl: 'not-a-url',
    });
    expect(invalid.success).toBe(false);
  });

  it('enforces minMatchScore bounds (0-100) on profile settings', () => {
    expect(updateProfileSchema.safeParse({ minMatchScore: 75 }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ minMatchScore: 150 }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ minMatchScore: -5 }).success).toBe(false);
  });

  it('calculates realistic monthly in-hand salary and detects offer red flags', () => {
    const res = calculateSalaryAndOfferFlags({
      annualCtcLpa: 12,
      variablePercent: 25,
      pfMode: 'capped_1800',
      noticePeriodDays: 90,
      company: 'Acme Tech',
      roleTitle: 'Full Stack Developer',
      offerText: 'Includes a 24-month service bond with training cost recovery.',
    });

    expect(res.estimatedMonthlyInHandInr).toBeGreaterThan(60_000);
    expect(res.estimatedMonthlyInHandInr).toBeLessThan(80_000);
    expect(res.redFlags.some((f) => f.title.includes('Variable'))).toBe(true);
    expect(res.redFlags.some((f) => f.title.includes('Notice Period'))).toBe(true);
    expect(res.redFlags.some((f) => f.title.includes('Bond'))).toBe(true);
    expect(res.negotiationScript.emailBody).toContain('Acme Tech');
  });
});
