import { describe, expect, test } from 'bun:test';

import {
  computeCompany,
  computeDepartment,
  computeRecruiter,
  computeStage,
  type StageRow,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_company: :580-588, _compute_department: :590-593,
// _compute_stage: :595-608, _compute_recruiter: :610-613.

describe('computeCompany (_compute_company, :580-588)', () => {
  const base = {
    jobId: null,
    jobCompanyId: null,
    departmentCompanyId: null,
    environmentCompanyId: 1n,
  };

  test('the department company wins when it equals the job company', () => {
    // :582-584.
    expect(computeCompany({ ...base, jobId: 5n, jobCompanyId: 7n, departmentCompanyId: 7n })).toBe(
      7n,
    );
  });

  test('the job company wins on a mismatch', () => {
    // :585-586.
    expect(computeCompany({ ...base, jobId: 5n, jobCompanyId: 7n, departmentCompanyId: 8n })).toBe(
      7n,
    );
  });

  test('the current company is the fallback', () => {
    // :587: company_id or self.env.company.id.
    expect(computeCompany(base)).toBe(1n);
  });

  test('a department company without a job is discarded', () => {
    // Faithful quirk: :582 compares against the empty job company (False), so a
    // set department company is dropped and :585 needs a job.
    expect(computeCompany({ ...base, departmentCompanyId: 8n })).toBe(1n);
  });

  test('the job company on an email application', () => {
    // Odoo tests: test_recruitment_process.py:144-158
    // (test_email_application_multi_company) and :160-203
    // (test_email_application_department_with_no_company, where the department
    // has no company and the job company is kept).
    expect(computeCompany({ ...base, jobId: 5n, jobCompanyId: 7n })).toBe(7n);
    expect(
      computeCompany({ ...base, jobId: 5n, jobCompanyId: 7n, departmentCompanyId: null }),
    ).toBe(7n);
  });
});

describe('computeDepartment (_compute_department, :590-593)', () => {
  test('the job department is copied', () => {
    // :592: department_id = job_id.department_id.id.
    // Odoo test: test_recruitment_process.py:160-203 asserts the applicant
    // department is the job department.
    expect(computeDepartment(4n)).toBe(4n);
  });

  test('no job department is null', () => {
    expect(computeDepartment(null)).toBeNull();
  });
});

function stage(id: bigint, overrides: Partial<Omit<StageRow, 'id'>> = {}): StageRow {
  return { id, jobIds: [], fold: false, sequence: 10, ...overrides };
}

describe('computeStage (_compute_stage, :595-608)', () => {
  test('a job without a stage gets its first open stage', () => {
    // :597-603: search ordered by sequence asc, limit 1.
    // Odoo test: test_recruitment_process.py:13-74 asserts the New stage of
    // the job after an email application.
    expect(
      computeStage({
        jobId: 7n,
        stageId: null,
        stages: [stage(1n, { jobIds: [], sequence: 5 }), stage(2n, { jobIds: [7n], sequence: 1 })],
      }),
    ).toBe(2n);
  });

  test('a folded stage is skipped', () => {
    // :600: ('fold', '=', False).
    expect(
      computeStage({ jobId: 7n, stageId: null, stages: [stage(1n, { fold: true, sequence: 1 })] }),
    ).toBeNull();
  });

  test('a stage of another job is skipped', () => {
    // :599: ('job_ids', '=', applicant.job_id.id).
    expect(
      computeStage({
        jobId: 7n,
        stageId: null,
        stages: [stage(1n, { jobIds: [8n], sequence: 1 })],
      }),
    ).toBeNull();
  });

  test('an existing stage is kept', () => {
    // :598: if not applicant.stage_id.
    expect(computeStage({ jobId: 7n, stageId: 9n, stages: [stage(1n)] })).toBe(9n);
  });

  test('no job clears the stage', () => {
    // :605-606: else applicant.stage_id = False.
    expect(computeStage({ jobId: null, stageId: 9n, stages: [stage(1n)] })).toBeNull();
  });

  test('a sequence tie keeps the input order', () => {
    // Odoo's SQL order is unspecified for equal sequences.
    expect(
      computeStage({
        jobId: 7n,
        stageId: null,
        stages: [stage(1n, { sequence: 4 }), stage(2n, { sequence: 4 })],
      }),
    ).toBe(1n);
  });
});

describe('computeRecruiter (_compute_recruiter, :610-613)', () => {
  test('the job recruiter is copied', () => {
    // Odoo test: test_recruitment_interviewer.py:148-164
    // (test_update_recruiter_for_ongoing_application); the job write only
    // reassigns ongoing applications (hr_job.py:348-378), outside this compute.
    expect(computeRecruiter(6n)).toBe(6n);
  });

  test('no job recruiter is null', () => {
    expect(computeRecruiter(null)).toBeNull();
  });
});
