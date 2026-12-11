import { describe, expect, test } from 'bun:test';

import { computeMatchingScores, computeMatchingSkillIds, type JobRequirements } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py
//   _compute_matching_skill_ids :50-69, _compute_matching_score :71-77,
//   _get_matching_scores :79-105.
// Odoo cases: tests/test_applicant_skills.py
//   test_compute_matching_skill_ids_scores_and_missing_skills :507-555,
//   test_compute_matching_skill_ids_with_matching_job_context :557-590,
//   test_compute_matching_skill_ids_without_requirements :592-604,
//   test_job_with_no_skills_and_degree_with_score_zero :499-505,
//   test_job_matching_score_with_zero_progress_skill :606-619,
//   test_display_name_with_matching_score_context :621-638.
// The skill levels of the setUp: level 1 = 34, level 2 = 68, level 3 = 100.

const JOB: JobRequirements = {
  skills: [
    { skillId: 1n, levelProgress: 34 },
    { skillId: 3n, levelProgress: 100 },
  ],
  expectedDegreeScore: 0.5,
};

describe('computeMatchingSkillIds (_compute_matching_skill_ids, :50-69)', () => {
  test('matching and missing job skills, and the degree match', () => {
    expect(
      computeMatchingSkillIds({
        job: JOB,
        currentSkills: [{ skillId: 1n }],
        applicantTypeScore: 0.75,
      }),
    ).toEqual({
      matchingSkillIds: [1n],
      missingSkillIds: [3n],
      isDegreeScoreMatching: true,
    });
  });

  test('the context job replaces the applicant job', () => {
    expect(
      computeMatchingSkillIds({
        job: { skills: [{ skillId: 2n, levelProgress: 34 }], expectedDegreeScore: null },
        currentSkills: [{ skillId: 2n }],
        applicantTypeScore: null,
      }),
    ).toEqual({ matchingSkillIds: [2n], missingSkillIds: [], isDegreeScoreMatching: false });
  });

  test('no job or no requirement is empty and false', () => {
    const empty = { matchingSkillIds: [], missingSkillIds: [], isDegreeScoreMatching: false };
    expect(
      computeMatchingSkillIds({
        job: null,
        currentSkills: [{ skillId: 1n }],
        applicantTypeScore: 1,
      }),
    ).toEqual(empty);
    expect(
      computeMatchingSkillIds({
        job: { skills: [], expectedDegreeScore: null },
        currentSkills: [{ skillId: 1n }],
        applicantTypeScore: 1,
      }),
    ).toEqual(empty);
  });

  test('an expected degree with score 0 still matches a degree', () => {
    // bool(job.expected_degree) is true for the record; 0.0 >= 0.0.
    expect(
      computeMatchingSkillIds({
        job: { skills: [], expectedDegreeScore: 0 },
        currentSkills: [],
        applicantTypeScore: null,
      }).isDegreeScoreMatching,
    ).toBe(true);
  });

  test('the matching ids are unique in current-skill order', () => {
    expect(
      computeMatchingSkillIds({
        job: {
          skills: [
            { skillId: 2n, levelProgress: 1 },
            { skillId: 1n, levelProgress: 1 },
          ],
          expectedDegreeScore: null,
        },
        currentSkills: [{ skillId: 1n }, { skillId: 2n }, { skillId: 1n }],
        applicantTypeScore: null,
      }).matchingSkillIds,
    ).toEqual([1n, 2n]);
  });
});

describe('computeMatchingScores (_get_matching_scores, :79-105)', () => {
  test('the Odoo example: degree 41, skills 37, matching 78', () => {
    expect(
      computeMatchingScores({
        job: JOB,
        currentSkills: [{ skillId: 1n, levelProgress: 68 }],
        applicantTypeScore: 0.75,
      }),
    ).toEqual({ degreeScore: 41, skillsScore: 37, matchingScore: 78 });
  });

  test('the context job example: skills 200, matching 200', () => {
    expect(
      computeMatchingScores({
        job: { skills: [{ skillId: 2n, levelProgress: 34 }], expectedDegreeScore: null },
        currentSkills: [{ skillId: 2n, levelProgress: 68 }],
        applicantTypeScore: null,
      }),
    ).toEqual({ degreeScore: 0, skillsScore: 200, matchingScore: 200 });
  });

  test('no job, no requirement or a zero job total is all zero', () => {
    const zero = { degreeScore: 0, skillsScore: 0, matchingScore: 0 };
    expect(
      computeMatchingScores({
        job: null,
        currentSkills: [{ skillId: 1n, levelProgress: 68 }],
        applicantTypeScore: 1,
      }),
    ).toEqual(zero);
    expect(
      computeMatchingScores({
        job: { skills: [], expectedDegreeScore: 0 },
        currentSkills: [],
        applicantTypeScore: 1,
      }),
    ).toEqual(zero);
    // test_job_matching_score_with_zero_progress_skill: a level with 0.
    expect(
      computeMatchingScores({
        job: { skills: [{ skillId: 1n, levelProgress: 0 }], expectedDegreeScore: null },
        currentSkills: [{ skillId: 1n, levelProgress: 68 }],
        applicantTypeScore: null,
      }),
    ).toEqual(zero);
  });

  test('the degree part only counts when the job degree is above 1', () => {
    // job_degree = 1: the applicant degree is ignored, the job degree stays in
    // the total.
    expect(
      computeMatchingScores({
        job: { skills: [], expectedDegreeScore: 0.01 },
        currentSkills: [],
        applicantTypeScore: 1,
      }),
    ).toEqual({ degreeScore: 0, skillsScore: 0, matchingScore: 0 });
  });

  test('rounds half to even like Python, not half up like Math.round', () => {
    // 100 * 1 / 8 = 12.5 exactly: Python round gives 12, Math.round gives 13.
    expect(
      computeMatchingScores({
        job: { skills: [{ skillId: 1n, levelProgress: 8 }], expectedDegreeScore: null },
        currentSkills: [{ skillId: 1n, levelProgress: 1 }],
        applicantTypeScore: null,
      }).skillsScore,
    ).toBe(12);
  });
});
