import { describe, expect, test } from 'bun:test';

import {
  computeApplicantMatchingScore,
  computeJobDisplayName,
  rankJobsForNameSearch,
  type JobApplicantMatchingValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_skills/models/hr_job.py
//   _compute_applicant_matching_score :18-44, _compute_display_name :79-85,
//   name_search :87-96.
// Odoo cases: tests/test_applicant_skills.py
//   test_job_matching_score_with_zero_progress_skill :606-619,
//   test_compute_matching_skill_ids_scores_and_missing_skills :507-555,
//   test_display_name_with_matching_score_context :621-638.

function matching(values: Partial<JobApplicantMatchingValues> = {}) {
  return computeApplicantMatchingScore({
    activeApplicantId: 1n,
    jobSkills: [],
    expectedDegreeScore: null,
    applicantCurrentSkills: [],
    applicantTypeScore: null,
    ...values,
  });
}

describe('computeApplicantMatchingScore (_compute_applicant_matching_score, :18-44)', () => {
  test('without an active applicant or without job skills everything is empty', () => {
    const empty = {
      applicantMatchingScore: 0,
      matchingApplicantSkillIds: [],
      missingApplicantSkillIds: [],
    };
    expect(matching({ activeApplicantId: null })).toEqual(empty);
    expect(matching({ jobSkills: [] })).toEqual(empty);
  });

  test('a job skill with zero progress gives a zero score', () => {
    // Odoo test: test_job_matching_score_with_zero_progress_skill :606-619.
    expect(
      matching({
        jobSkills: [{ skillId: 1n, levelProgress: 0 }],
      }).applicantMatchingScore,
    ).toBe(0);
  });

  test('matches the skills the applicant has and misses the others', () => {
    // The Odoo setUp of test_compute_matching_skill_ids_scores_and_missing_skills:
    // job skills 1@34 and 3@100, job degree 50, applicant skill 1@68 and
    // degree 75. 143 / 184 * 100; the test asserts the applicant-side scores,
    // not this job-side float.
    const result = matching({
      jobSkills: [
        { skillId: 1n, levelProgress: 34 },
        { skillId: 3n, levelProgress: 100 },
      ],
      expectedDegreeScore: 0.5,
      applicantCurrentSkills: [{ skillId: 1n, levelProgress: 68 }],
      applicantTypeScore: 0.75,
    });
    expect(result.matchingApplicantSkillIds).toEqual([1n]);
    expect(result.missingApplicantSkillIds).toEqual([3n]);
    expect(result.applicantMatchingScore).toBeCloseTo(77.7174, 4);
  });

  test('the display-name case scores 100', () => {
    // test_display_name_with_matching_score_context :621-638.
    expect(
      matching({
        jobSkills: [{ skillId: 1n, levelProgress: 68 }],
        applicantCurrentSkills: [{ skillId: 1n, levelProgress: 68 }],
      }).applicantMatchingScore,
    ).toBe(100);
  });
});

describe('computeJobDisplayName (_compute_display_name, :79-85)', () => {
  test('appends a truthy matching score', () => {
    expect(
      computeJobDisplayName({
        showMatchingScoreInName: true,
        displayName: 'Developer',
        name: 'Developer',
        applicantMatchingScore: 100,
      }),
    ).toBe('Developer \t --100%--');
  });

  test('keeps the name without the flag or with a zero score', () => {
    expect(
      computeJobDisplayName({
        showMatchingScoreInName: false,
        displayName: 'Developer',
        name: 'Developer',
        applicantMatchingScore: 100,
      }),
    ).toBe('Developer');
    expect(
      computeJobDisplayName({
        showMatchingScoreInName: true,
        displayName: 'Developer',
        name: 'Developer',
        applicantMatchingScore: 0,
      }),
    ).toBe('Developer');
  });

  test('formats half to even', () => {
    expect(
      computeJobDisplayName({
        showMatchingScoreInName: true,
        displayName: null,
        name: 'Developer',
        applicantMatchingScore: 12.5,
      }),
    ).toBe('Developer \t --12%--');
  });
});

describe('rankJobsForNameSearch (name_search, :87-96)', () => {
  const jobs = [
    { id: 1n, displayName: 'A', noOfRecruitment: 0, applicantMatchingScore: 90 },
    { id: 2n, displayName: 'B', noOfRecruitment: 2, applicantMatchingScore: 10 },
    { id: 3n, displayName: 'C', noOfRecruitment: 0, applicantMatchingScore: 50 },
    { id: 4n, displayName: 'D', noOfRecruitment: 1, applicantMatchingScore: 10 },
  ];

  test('excludes the active applicant job ids', () => {
    // 4 has recruitment, 1 does not; both remaining rows keep their order.
    expect(
      rankJobsForNameSearch({ jobs, excludedJobIds: [2n, 3n], limit: 10 }).map((row) => row.id),
    ).toEqual([4n, 1n]);
  });

  test('sorts by has-recruitment then matching score, both descending', () => {
    // 2 and 4 tie on (has recruitment, 10): the stable sort keeps 2 first.
    expect(
      rankJobsForNameSearch({ jobs, excludedJobIds: [], limit: 10 }).map((row) => row.id),
    ).toEqual([2n, 4n, 1n, 3n]);
  });

  test('applies the limit after sorting', () => {
    expect(
      rankJobsForNameSearch({ jobs, excludedJobIds: [], limit: 2 }).map((row) => row.id),
    ).toEqual([2n, 4n]);
  });

  test('equal keys keep the search order (stable sort)', () => {
    const tied = [
      { id: 5n, displayName: 'E', noOfRecruitment: 1, applicantMatchingScore: 10 },
      { id: 6n, displayName: 'F', noOfRecruitment: 1, applicantMatchingScore: 10 },
    ];
    expect(
      rankJobsForNameSearch({ jobs: tied, excludedJobIds: [], limit: 10 }).map((row) => row.id),
    ).toEqual([5n, 6n]);
  });
});
