import { describe, expect, test } from 'bun:test';

import { getJobAddApplicantsContext } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py
//   action_job_add_applicants :165-177.
// Odoo case: tests/test_recruitment_skills.py
//   test_move_applicant_to_matching_job :317-349 builds the context through
//   this action; the search rows are inputs here.

describe('getJobAddApplicantsContext (action_job_add_applicants, :165-177)', () => {
  test('a single applicant exposes its skills, id and job ids', () => {
    expect(
      getJobAddApplicantsContext({
        applicantCount: 1,
        applicantId: 5n,
        applicantSkillIds: [10n, 20n],
        jobId: 1n,
        poolLinkedJobIds: null,
        similarApplicantJobIds: [4n, 5n],
      }),
    ).toEqual({
      activeApplicantSkillIds: [10n, 20n],
      activeApplicantId: 5n,
      activeApplicantJobIds: [1n, 4n, 5n],
    });
  });

  test('a pool member unions its pool linked applicants job ids', () => {
    expect(
      getJobAddApplicantsContext({
        applicantCount: 1,
        applicantId: 5n,
        applicantSkillIds: [],
        jobId: 1n,
        poolLinkedJobIds: [2n, 1n, 3n],
        similarApplicantJobIds: [9n],
      })?.activeApplicantJobIds,
    ).toEqual([1n, 2n, 3n]);
  });

  test('the recordset union deduplicates and keeps the first-seen order', () => {
    expect(
      getJobAddApplicantsContext({
        applicantCount: 1,
        applicantId: 5n,
        applicantSkillIds: [],
        jobId: null,
        poolLinkedJobIds: null,
        similarApplicantJobIds: [7n, 7n, 6n],
      })?.activeApplicantJobIds,
    ).toEqual([7n, 6n]);
  });

  test('more than one applicant is not extended', () => {
    expect(
      getJobAddApplicantsContext({
        applicantCount: 2,
        applicantId: 5n,
        applicantSkillIds: [],
        jobId: 1n,
        poolLinkedJobIds: null,
        similarApplicantJobIds: [],
      }),
    ).toBeNull();
  });
});
