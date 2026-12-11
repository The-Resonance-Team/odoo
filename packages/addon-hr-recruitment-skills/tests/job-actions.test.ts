import { describe, expect, test } from 'bun:test';

import {
  computeMatchingApplicantsActionContext,
  computeMatchingApplicantsDomain,
  getJobAddApplicantsActionContext,
  planMatchingApplicantSequences,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_skills/models/hr_job.py
//   action_search_matching_applicants :46-77,
//   action_job_add_applicants :98-103.
// Odoo case: tests/test_recruitment_skills.py
//   test_move_applicant_to_matching_job :317-349 reads the action context and
//   domain and moves the applicant.

describe('computeMatchingApplicantsActionContext (:46-77)', () => {
  test('sets the matching job, drops the applicants default and adds talents', () => {
    const base = { search_default_applicants: true, search_default_my: 1 };
    expect(computeMatchingApplicantsActionContext(base, 7n)).toEqual({
      search_default_my: 1,
      matching_job_id: 7n,
      search_default_talents: true,
    });
    expect(base).toEqual({ search_default_applicants: true, search_default_my: 1 });
  });

  test('a context without search_default_applicants throws like the Odoo KeyError', () => {
    expect(() => computeMatchingApplicantsActionContext({}, 7n)).toThrow();
  });
});

describe('computeMatchingApplicantsDomain (:46-77)', () => {
  test('another job with one of the job skills', () => {
    expect(computeMatchingApplicantsDomain(7n, [10n, 20n])).toEqual([
      ['job_id', '!=', 7n],
      ['skill_ids', 'in', [10n, 20n]],
    ]);
  });
});

describe('planMatchingApplicantSequences (:46-77)', () => {
  test('sorts by matching score descending and assigns the sequence', () => {
    expect(
      planMatchingApplicantSequences([
        { id: 1n, matchingScore: 10 },
        { id: 2n, matchingScore: 30 },
        { id: 3n, matchingScore: 30 },
      ]),
    ).toEqual([
      { id: 2n, sequence: 0 },
      { id: 3n, sequence: 1 },
      { id: 1n, sequence: 2 },
    ]);
  });
});

describe('getJobAddApplicantsActionContext (action_job_add_applicants, :98-103)', () => {
  test('a single job exposes its id and application ids', () => {
    expect(
      getJobAddApplicantsActionContext({ jobCount: 1, jobId: 7n, applicationIds: [3n, 4n] }),
    ).toEqual({ activeJobId: 7n, activeJobApplicantIds: [3n, 4n] });
  });

  test('more than one job is not extended', () => {
    expect(
      getJobAddApplicantsActionContext({ jobCount: 2, jobId: 7n, applicationIds: [] }),
    ).toBeNull();
  });
});
