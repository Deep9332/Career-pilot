import { describe, expect, it } from 'vitest';
import { analyzeResumeFallback } from '../src/ai/resume-analyzer.js';
import { scoreJobAgainstCandidate } from '../src/services/job.service.js';

describe('Resume Skill Extraction & Job Matching', () => {
  it('extracts skills, experience years, and suggested roles from resume text', () => {
    const text = `
      Deep Prajapati
      Location: Ahmedabad, India
      Summary: Full Stack Developer with 2 years of experience building scalable TypeScript web applications.
      Skills: React, TypeScript, Node.js, Express.js, PostgreSQL, Docker, Tailwind CSS.
      Built scalable apps improving latency by 35%. GitHub: https://github.com/Deep9332
      Education
      B.Tech in Computer Engineering - Gujarat Technological University, 2025
    `;

    const result = analyzeResumeFallback(text);
    expect(result.extractedSkills).toEqual(
      expect.arrayContaining(['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker'])
    );
    expect(result.experienceYears).toBe(2);
    expect(result.suggestedRoles).toContain('Full Stack Developer');
    expect(result.location).toContain('Ahmedabad');
    expect(result.experienceSummary).toContain('Full Stack Developer');
    expect(result.education?.[0]?.degree).toContain('B.Tech');
    expect(result.education?.[0]?.year).toBe('2025');
  });

  it('scores jobs case-insensitively without false-matching short tokens', () => {
    const job = {
      title: 'Senior React & TypeScript Engineer',
      location: 'Remote - India',
      description: 'Looking for good communication and experience with Node.js and PostgreSQL.',
      requiredSkills: ['react', 'typescript', 'node.js'],
    };

    const score = scoreJobAgainstCandidate(job, {
      candidateSkills: ['React', 'TypeScript', 'Go'],
      preferredRoles: ['React Engineer'],
      preferredLocations: ['Remote'],
    });

    expect(score.matchedSkills).toEqual(['React', 'TypeScript']);
    expect(score.matchedSkills).not.toContain('Go');
    expect(score.roleMatched).toBe(true);
    expect(score.locationMatched).toBe(true);
    expect(score.skillMatchScore).toBeGreaterThan(60);
  });
});
