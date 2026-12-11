import { describe, expect, test } from 'bun:test';

import type { ApplicantRow, JobEmployeeRow } from '../index';
import {
  computeAllApplicationCount,
  computeApplicantHired,
  computeJobApplicationCount,
  computeEmployeeCount,
  computeExtendedInterviewerIds,
  computeNoOfHiredEmployee,
  computeOldApplicationCount,
  computeOpenApplicationCount,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_job.py.
// _compute_no_of_hired_employee :111-124, _compute_extended_interviewer_ids :153-164,
// _compute_all_application_count :212-222, _compute_application_count :224-228,
// _compute_open_application_count :230-237, _compute_employee_count :239-252,
// _compute_applicant_hired :296-304, _compute_old_application_count :306-309.

function applicant(values: Partial<ApplicantRow> & Pick<ApplicantRow, 'jobId'>): ApplicantRow {
  return {
    active: true,
    refuseReasonId: null,
    stageId: null,
    dateClosed: null,
    interviewerIds: [],
    ...values,
  };
}

describe('computeJobApplicationCount (_compute_application_count, :224-228)', () => {
  test('counts active applications per job and defaults to zero', () => {
    // _read_group([('job_id', 'in', ids)], ['job_id'], ['__count']) keeps the
    // default active test, and result.get(job.id, 0) fills the jobs without rows.
    const counts = computeJobApplicationCount(
      [1n, 2n, 3n],
      [
        applicant({ jobId: 1n }),
        applicant({ jobId: 1n }),
        applicant({ jobId: 1n, active: false }),
        applicant({ jobId: 2n }),
        applicant({ jobId: null }),
      ],
    );
    expect(counts.get(1n)).toBe(2);
    expect(counts.get(2n)).toBe(1);
    expect(counts.get(3n)).toBe(0);
  });
});

describe('computeAllApplicationCount (_compute_all_application_count, :212-222)', () => {
  test('keeps active applications and archived refused ones', () => {
    // with_context(active_test=False) and
    // | ('active', '=', True), & ('active', '=', False), ('refuse_reason_id', '!=', False).
    const counts = computeAllApplicationCount(
      [1n, 2n],
      [
        applicant({ jobId: 1n }),
        applicant({ jobId: 1n, active: false, refuseReasonId: 7n }),
        applicant({ jobId: 1n, active: false }),
        applicant({ jobId: 2n, active: false, refuseReasonId: 8n }),
      ],
    );
    expect(counts.get(1n)).toBe(2);
    expect(counts.get(2n)).toBe(1);
  });
});

describe('computeOpenApplicationCount (_compute_open_application_count, :230-237)', () => {
  const hired = new Set([9n]);

  test('counts active applications outside the hired stages', () => {
    const counts = computeOpenApplicationCount(
      [1n],
      [
        applicant({ jobId: 1n, stageId: 3n }),
        applicant({ jobId: 1n, stageId: 9n }),
        // stage_id NOT IN (...) is NULL for a missing stage, so it is excluded.
        applicant({ jobId: 1n, stageId: null }),
        applicant({ jobId: 1n, stageId: 4n, active: false }),
      ],
      hired,
    );
    expect(counts.get(1n)).toBe(1);
  });

  test('an empty hired set keeps every active staged application', () => {
    const counts = computeOpenApplicationCount(
      [1n],
      [applicant({ jobId: 1n, stageId: 3n }), applicant({ jobId: 1n, stageId: null })],
      [],
    );
    expect(counts.get(1n)).toBe(1);
  });
});

describe('computeApplicantHired (_compute_applicant_hired, :296-304)', () => {
  test('counts active applications in a hired stage', () => {
    const counts = computeApplicantHired(
      [1n, 2n],
      [
        applicant({ jobId: 1n, stageId: 9n }),
        applicant({ jobId: 1n, stageId: 3n }),
        applicant({ jobId: 1n, stageId: null }),
        applicant({ jobId: 1n, stageId: 9n, active: false }),
        applicant({ jobId: 2n, stageId: 9n }),
      ],
      [9n],
    );
    expect(counts.get(1n)).toBe(1);
    expect(counts.get(2n)).toBe(1);
  });
});

describe('computeNoOfHiredEmployee (_compute_no_of_hired_employee, :111-124)', () => {
  test('counts closed applications whether archived or not', () => {
    // The domain spells out | active=False, active=True, so no active test applies.
    const counts = computeNoOfHiredEmployee(
      [1n, 2n],
      [
        applicant({ jobId: 1n, dateClosed: '2026-01-01' }),
        applicant({ jobId: 1n, dateClosed: '2026-01-02', active: false }),
        applicant({ jobId: 1n }),
        applicant({ jobId: 2n, dateClosed: '2026-02-01' }),
      ],
    );
    expect(counts.get(1n)).toBe(2);
    expect(counts.get(2n)).toBe(1);
  });
});

describe('computeOldApplicationCount (_compute_old_application_count, :306-309)', () => {
  test('subtracts the new application count', () => {
    // job.old_application_count = job.application_count - job.new_application_count.
    expect(computeOldApplicationCount({ applicationCount: 5, newApplicationCount: 2 })).toBe(3);
    expect(computeOldApplicationCount({ applicationCount: 1, newApplicationCount: 4 })).toBe(-3);
  });
});

describe('computeExtendedInterviewerIds (_compute_extended_interviewer_ids, :153-164)', () => {
  test('unions the interviewers of each job and sorts the ids', () => {
    // interviewers_by_job[job_id] |= set(interviewer_ids), assigned as (6, 0, list).
    const result = computeExtendedInterviewerIds(
      [1n, 2n],
      [
        applicant({ jobId: 1n, interviewerIds: [5n, 3n] }),
        applicant({ jobId: 1n, interviewerIds: [3n, 4n] }),
        applicant({ jobId: 1n, interviewerIds: [8n], active: false }),
        applicant({ jobId: 2n, interviewerIds: [] }),
      ],
    );
    expect(result.get(1n)).toEqual([3n, 4n, 5n]);
    expect(result.get(2n)).toEqual([]);
  });
});

describe('computeEmployeeCount (_compute_employee_count, :239-252)', () => {
  function employee(
    values: Partial<JobEmployeeRow> & Pick<JobEmployeeRow, 'jobId'>,
  ): JobEmployeeRow {
    return { companyId: 1n, active: true, ...values };
  }

  test('counts active employees in the allowed companies', () => {
    const counts = computeEmployeeCount(
      [1n, 2n],
      [
        employee({ jobId: 1n }),
        employee({ jobId: 1n, companyId: 2n }),
        employee({ jobId: 1n, companyId: null }),
        employee({ jobId: 1n, active: false }),
        employee({ jobId: 2n, companyId: 2n }),
      ],
      [1n],
    );
    expect(counts.get(1n)).toBe(1);
    expect(counts.get(2n)).toBe(0);
  });
});
