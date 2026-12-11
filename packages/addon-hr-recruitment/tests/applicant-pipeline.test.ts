import { describe, expect, test } from 'bun:test';

import {
  computeApplicationStatus,
  computeCompany,
  computeDepartment,
  computeRecruiter,
  computeStage,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_company: :580-588, _compute_department: :590-593,
// _compute_stage: :595-608, _compute_recruiter: :610-613,
// _compute_application_status: :512-522.
// Odoo cases: test_recruitment_process.py:13-67 (stage from job),
// :144-158 (company from job) and :160-203 (department without company);
// test_recruitment_interviewer.py:144-165 (recruiter propagation).

describe('computeCompany (_compute_company, :580-588)', () => {
  test('the department company wins when it equals the job company', () => {
    // :583-584: department_id.company_id == job_id.company_id.
    expect(
      computeCompany({
        departmentCompanyId: 1n,
        jobId: 5n,
        jobCompanyId: 1n,
        environmentCompanyId: 9n,
      }),
    ).toBe(1n);
  });

  test('a different department company is ignored in favour of the job', () => {
    // :585-586: if not company_id and job_id.
    expect(
      computeCompany({
        departmentCompanyId: 2n,
        jobId: 5n,
        jobCompanyId: 1n,
        environmentCompanyId: 9n,
      }),
    ).toBe(1n);
  });

  test('an emailed applicant keeps the job company', () => {
    // test_recruitment_process.py:144-158: the job is in another company.
    expect(
      computeCompany({
        departmentCompanyId: null,
        jobId: 5n,
        jobCompanyId: 7n,
        environmentCompanyId: 9n,
      }),
    ).toBe(7n);
  });

  test('a department without a company falls back to the job company', () => {
    // test_recruitment_process.py:160-203: Mystery Department has no company.
    expect(
      computeCompany({
        departmentCompanyId: null,
        jobId: 5n,
        jobCompanyId: 7n,
        environmentCompanyId: 9n,
      }),
    ).toBe(7n);
  });

  test('a department company alone does not win without a job', () => {
    // :583 compares against an empty job company; :585 needs job_id; :587
    // falls back to the environment company.
    expect(
      computeCompany({
        departmentCompanyId: 3n,
        jobId: null,
        jobCompanyId: null,
        environmentCompanyId: 9n,
      }),
    ).toBe(9n);
  });

  test('an empty result uses the environment company', () => {
    expect(
      computeCompany({
        departmentCompanyId: null,
        jobId: null,
        jobCompanyId: null,
        environmentCompanyId: 9n,
      }),
    ).toBe(9n);
  });
});

describe('computeDepartment (_compute_department, :590-593)', () => {
  test('the department is the job department', () => {
    // test_recruitment_process.py:201: applicant.department_id == Mystery Department.
    expect(computeDepartment(4n)).toBe(4n);
  });

  test('no job department is unset', () => {
    expect(computeDepartment(null)).toBeNull();
  });
});

describe('computeStage (_compute_stage, :595-608)', () => {
  const job = 5n;
  const stages = [
    { id: 10n, jobIds: [], fold: false, sequence: 20 },
    { id: 11n, jobIds: [job], fold: false, sequence: 30 },
    { id: 12n, jobIds: [job], fold: true, sequence: 1 },
    { id: 13n, jobIds: [6n], fold: false, sequence: 2 },
  ];

  test('the first non-folded stage for the job or all jobs, by sequence', () => {
    // :598-604: domain (job_ids = False or job_id) and fold = False,
    // order sequence asc, limit 1.
    expect(computeStage({ jobId: job, stageId: null, stages })).toBe(10n);
  });

  test('an existing stage is kept', () => {
    // :600-601: only search when stage_id is unset.
    expect(computeStage({ jobId: job, stageId: 99n, stages })).toBe(99n);
  });

  test('no matching stage is unset', () => {
    expect(computeStage({ jobId: job, stageId: null, stages: [] })).toBeNull();
    expect(
      computeStage({
        jobId: job,
        stageId: null,
        stages: [{ id: 20n, jobIds: [6n], fold: false, sequence: 1 }],
      }),
    ).toBeNull();
  });

  test('no job clears the stage', () => {
    // :605-606: else stage_id = False.
    expect(computeStage({ jobId: null, stageId: 99n, stages })).toBeNull();
  });

  test('a stage from the job is the New stage', () => {
    // test_recruitment_process.py:66-67: applicant.stage_id is stage_job0.
    expect(
      computeStage({
        jobId: job,
        stageId: null,
        stages: [{ id: 1n, jobIds: [job], fold: false, sequence: 1 }],
      }),
    ).toBe(1n);
  });
});

describe('computeRecruiter (_compute_recruiter, :610-613)', () => {
  test('the recruiter is the job recruiter', () => {
    // test_recruitment_interviewer.py:144-165: changing the job recruiter
    // updates the applicant recruiter.
    expect(computeRecruiter(7n)).toBe(7n);
  });

  test('no job recruiter is unset', () => {
    expect(computeRecruiter(null)).toBeNull();
  });
});

describe('computeApplicationStatus (_compute_application_status, :512-522)', () => {
  test('a refuse reason wins', () => {
    expect(
      computeApplicationStatus({
        refuseReasonId: 3n,
        active: false,
        dateClosed: new Date('2024-01-01T00:00:00Z'),
      }),
    ).toBe('refused');
  });

  test('an inactive applicant is archived', () => {
    expect(
      computeApplicationStatus({ refuseReasonId: null, active: false, dateClosed: null }),
    ).toBe('archived');
  });

  test('a close date makes it hired', () => {
    expect(
      computeApplicationStatus({
        refuseReasonId: null,
        active: true,
        dateClosed: new Date('2024-01-01T00:00:00Z'),
      }),
    ).toBe('hired');
  });

  test('otherwise it is ongoing', () => {
    expect(computeApplicationStatus({ refuseReasonId: null, active: true, dateClosed: null })).toBe(
      'ongoing',
    );
  });
});
