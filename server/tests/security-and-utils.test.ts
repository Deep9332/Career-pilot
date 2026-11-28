import { describe, expect, it } from 'vitest';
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
});
