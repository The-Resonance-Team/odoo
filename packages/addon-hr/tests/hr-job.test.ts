import { describe, expect, test } from 'bun:test';

import {
  checkJobCompany,
  checkJobNameUnique,
  checkJobRecruitmentCount,
  computeJobEmployees,
  isRecruiterEligible,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_job.py.
// _recruiter_domain: :13-17, constraints: :47-54, _compute_employees: :56-62,
// company_id and check_company: :31-43.

describe('computeJobEmployees (_compute_employees, :56-62)', () => {
  test('expected employees is current employees plus the target', () => {
    // :61-62: no_of_employee = count; expected_employees = count + no_of_recruitment.
    expect(computeJobEmployees({ employeeCount: 3, noOfRecruitment: 2 })).toEqual({
      noOfEmployee: 3,
      expectedEmployees: 5,
    });
  });

  test('no current employee still forecasts the target', () => {
    expect(computeJobEmployees({ employeeCount: 0, noOfRecruitment: 1 })).toEqual({
      noOfEmployee: 0,
      expectedEmployees: 1,
    });
  });

  test('a zero target only counts current employees', () => {
    expect(computeJobEmployees({ employeeCount: 4, noOfRecruitment: 0 })).toEqual({
      noOfEmployee: 4,
      expectedEmployees: 4,
    });
  });
});

describe('isRecruiterEligible (_recruiter_domain, :13-17)', () => {
  test('an internal user is a recruiter', () => {
    // Domain [('user_id', '!=', False), ('user_id.share', '=', False)].
    expect(isRecruiterEligible({ userId: 7n, userShare: false })).toBe(true);
  });

  test('a share user is not a recruiter', () => {
    expect(isRecruiterEligible({ userId: 7n, userShare: true })).toBe(false);
  });

  test('an unset user is not a recruiter', () => {
    // user_id.share is NULL for an unset user, which does not match = False.
    expect(isRecruiterEligible({ userId: null, userShare: false })).toBe(false);
  });
});

describe('checkJobRecruitmentCount (_no_of_recruitment_positive, :51-54)', () => {
  test('a negative target is rejected with the constraint message', () => {
    expect(checkJobRecruitmentCount(-1)).toBe(
      'The expected number of new employees must be positive.',
    );
  });

  test('zero and positive targets pass', () => {
    // CHECK(no_of_recruitment >= 0).
    expect(checkJobRecruitmentCount(0)).toBeNull();
    expect(checkJobRecruitmentCount(3)).toBeNull();
  });

  test('an unset target passes the SQL check', () => {
    // NULL >= 0 is NULL, which PostgreSQL accepts.
    expect(checkJobRecruitmentCount(null)).toBeNull();
  });
});

describe('checkJobNameUnique (_name_company_uniq, :47-50)', () => {
  const job = { name: 'Developer', companyId: 1n, departmentId: 2n };

  test('the same name in the same company and department is rejected', () => {
    expect(checkJobNameUnique(job, [{ name: 'Developer', companyId: 1n, departmentId: 2n }])).toBe(
      'The name of the job position must be unique per department in company!',
    );
  });

  test('another department does not conflict', () => {
    expect(
      checkJobNameUnique(job, [{ name: 'Developer', companyId: 1n, departmentId: 3n }]),
    ).toBeNull();
  });

  test('another company does not conflict', () => {
    expect(
      checkJobNameUnique(job, [{ name: 'Developer', companyId: 2n, departmentId: 2n }]),
    ).toBeNull();
  });

  test('another name does not conflict', () => {
    expect(
      checkJobNameUnique(job, [{ name: 'Manager', companyId: 1n, departmentId: 2n }]),
    ).toBeNull();
  });

  test('jobs without a department never conflict', () => {
    // PostgreSQL unique indexes treat NULLs as distinct.
    expect(
      checkJobNameUnique({ name: 'Developer', companyId: 1n, departmentId: null }, [
        { name: 'Developer', companyId: 1n, departmentId: null },
      ]),
    ).toBeNull();
    expect(
      checkJobNameUnique(job, [{ name: 'Developer', companyId: 1n, departmentId: null }]),
    ).toBeNull();
  });

  test('no existing job never conflicts', () => {
    expect(checkJobNameUnique(job, [])).toBeNull();
  });
});

describe('checkJobCompany (company_id required :43, check_company :31-42)', () => {
  test('a department in the same company is consistent', () => {
    expect(checkJobCompany({ companyId: 1n, departmentCompanyId: 1n })).toBeNull();
  });

  test('a department in another company is rejected', () => {
    expect(checkJobCompany({ companyId: 1n, departmentCompanyId: 2n })).toBe(
      'The department of the job position belongs to another company.',
    );
  });

  test('a recruiter in another company is rejected', () => {
    expect(checkJobCompany({ companyId: 1n, recruiterCompanyId: 2n })).toBe(
      'The recruiter of the job position belongs to another company.',
    );
  });

  test('a department without a company is allowed', () => {
    // _check_company_domain: company_id in [job.company_id, False].
    expect(checkJobCompany({ companyId: 1n, departmentCompanyId: null })).toBeNull();
  });

  test('a job without a company is rejected', () => {
    expect(checkJobCompany({ companyId: null })).toBe('The job position must belong to a company.');
  });
});
