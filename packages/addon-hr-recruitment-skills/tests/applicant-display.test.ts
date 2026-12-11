import { describe, expect, test } from 'bun:test';

import {
  computeApplicantDisplayName,
  rankApplicantsForNameSearch,
  type ApplicantDisplayNameValues,
  type JobRequirements,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py
//   _compute_display_name :215-223, name_search :225-236.
// Odoo case: tests/test_applicant_skills.py
//   test_display_name_with_matching_score_context :621-638.

function display(values: Partial<ApplicantDisplayNameValues> = {}): string | null {
  return computeApplicantDisplayName({
    showPartnerName: true,
    partnerName: 'Test Applicant',
    name: 'Test Applicant',
    showMatchingScoreInName: true,
    job: null,
    currentSkills: [],
    applicantTypeScore: null,
    storedMatchingScore: 0,
    ...values,
  });
}

describe('computeApplicantDisplayName (_compute_display_name, :215-223)', () => {
  test('the matching score is appended to the display name', () => {
    // Odoo test: target job with skill level 2 (68) and applicant level 2
    // (68) gives 100.
    const job: JobRequirements = {
      skills: [{ skillId: 1n, levelProgress: 68 }],
      expectedDegreeScore: null,
    };
    expect(
      display({
        job,
        currentSkills: [{ skillId: 1n, levelProgress: 68 }],
      }),
    ).toBe('Test Applicant \t --100%--');
  });

  test('without a context job the stored matching score is used', () => {
    expect(display({ storedMatchingScore: 78 })).toBe('Test Applicant \t --78%--');
  });

  test('without the context flag or with a zero score the name is unchanged', () => {
    expect(display({ showMatchingScoreInName: false, storedMatchingScore: 78 })).toBe(
      'Test Applicant',
    );
    expect(display({ storedMatchingScore: 0 })).toBe('Test Applicant');
  });

  test('falls back to the applicant name when the base display name is empty', () => {
    expect(display({ partnerName: null, name: 'Other Name', storedMatchingScore: 50 })).toBe(
      'Other Name \t --50%--',
    );
  });

  test('formats half to even like Python f"{score:.0f}"', () => {
    // 100 * 1 / 8 = 12.5 formats as 12 in Python.
    expect(
      display({
        job: { skills: [{ skillId: 1n, levelProgress: 8 }], expectedDegreeScore: null },
        currentSkills: [{ skillId: 1n, levelProgress: 1 }],
      }),
    ).toBe('Test Applicant \t --12%--');
  });
});

describe('rankApplicantsForNameSearch (name_search, :225-236)', () => {
  const job: JobRequirements = {
    skills: [{ skillId: 1n, levelProgress: 34 }],
    expectedDegreeScore: null,
  };

  test('sorts by the computed score descending and applies the limit', () => {
    const ranked = rankApplicantsForNameSearch({
      job,
      limit: 10,
      applicants: [
        {
          id: 1n,
          displayName: 'A',
          matchingScore: 0,
          currentSkills: [{ skillId: 1n, levelProgress: 68 }],
          applicantTypeScore: null,
        },
        {
          id: 2n,
          displayName: 'B',
          matchingScore: 0,
          currentSkills: [{ skillId: 1n, levelProgress: 17 }],
          applicantTypeScore: null,
        },
      ],
    });
    expect(ranked).toEqual([
      { id: 1n, displayName: 'A' },
      { id: 2n, displayName: 'B' },
    ]);
  });

  test('without a job it sorts by the stored matching score', () => {
    const ranked = rankApplicantsForNameSearch({
      job: null,
      limit: 2,
      applicants: [
        {
          id: 1n,
          displayName: 'A',
          matchingScore: 10,
          currentSkills: [],
          applicantTypeScore: null,
        },
        {
          id: 2n,
          displayName: 'B',
          matchingScore: 30,
          currentSkills: [],
          applicantTypeScore: null,
        },
        {
          id: 3n,
          displayName: 'C',
          matchingScore: 20,
          currentSkills: [],
          applicantTypeScore: null,
        },
      ],
    });
    expect(ranked).toEqual([
      { id: 2n, displayName: 'B' },
      { id: 3n, displayName: 'C' },
    ]);
  });

  test('equal scores keep the search order (stable sort)', () => {
    const ranked = rankApplicantsForNameSearch({
      job: null,
      limit: 10,
      applicants: [
        { id: 1n, displayName: 'A', matchingScore: 5, currentSkills: [], applicantTypeScore: null },
        { id: 2n, displayName: 'B', matchingScore: 5, currentSkills: [], applicantTypeScore: null },
      ],
    });
    expect(ranked.map((row) => row.id)).toEqual([1n, 2n]);
  });
});
