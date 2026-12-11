import { describe, expect, test } from 'bun:test';

import type { RecruitmentStageRef } from '../index';
import {
  computeAliasDefaults,
  computeCompanyPartnerId,
  computeDefaultAddressId,
  computeSalaryRange,
  getFirstStage,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_job.py.
// _default_address_id :16-22, _get_first_stage :254-259,
// _alias_get_creation_values :311-322, _onchange_salary :324-327,
// _compute_company_partner_id :329-332.

describe('computeCompanyPartnerId (_compute_company_partner_id, :329-332)', () => {
  test('prefers the job company partner', () => {
    // job.company_id.partner_id or self.env.company.partner_id.
    expect(computeCompanyPartnerId({ companyPartnerId: 4n, currentCompanyPartnerId: 7n })).toBe(4n);
  });

  test('falls back to the current company partner', () => {
    expect(computeCompanyPartnerId({ companyPartnerId: null, currentCompanyPartnerId: 7n })).toBe(
      7n,
    );
  });

  test('stays empty when neither partner is set', () => {
    expect(
      computeCompanyPartnerId({ companyPartnerId: null, currentCompanyPartnerId: null }),
    ).toBeNull();
  });
});

describe('computeAliasDefaults (_alias_get_creation_values, :311-322)', () => {
  const base = {
    existingDefaults: { source_id: 3 },
    jobId: 10n,
    departmentId: 20n,
    departmentCompanyId: 30n,
    companyId: 40n,
    recruiterId: 50n,
  };

  test('keeps existing defaults and sets the job fields', () => {
    expect(computeAliasDefaults(base)).toEqual({
      source_id: 3,
      job_id: 10n,
      department_id: 20n,
      company_id: 30n,
      recruiter_id: 50n,
    });
  });

  test('falls back to the job company when the department has none', () => {
    // company_id: self.department_id.company_id.id or self.company_id.id.
    expect(computeAliasDefaults({ ...base, departmentCompanyId: null }).company_id).toBe(40n);
  });

  test('keeps empty relations as null', () => {
    expect(
      computeAliasDefaults({
        existingDefaults: {},
        jobId: 10n,
        departmentId: null,
        departmentCompanyId: null,
        companyId: null,
        recruiterId: null,
      }),
    ).toEqual({ job_id: 10n, department_id: null, company_id: null, recruiter_id: null });
  });
});

describe('getFirstStage (_get_first_stage, :254-259)', () => {
  function stage(
    values: Partial<RecruitmentStageRef> & Pick<RecruitmentStageRef, 'id'>,
  ): RecruitmentStageRef {
    return { sequence: 10, jobIds: [], ...values };
  }

  test('a generic stage applies to every job', () => {
    const generic = stage({ id: 1n, sequence: 20 });
    expect(getFirstStage([generic], 5n)).toBe(generic);
  });

  test('a job-specific stage only applies to its job', () => {
    const specific = stage({ id: 2n, jobIds: [5n] });
    expect(getFirstStage([specific], 5n)).toBe(specific);
    expect(getFirstStage([specific], 6n)).toBeNull();
  });

  test('the lowest sequence wins across generic and specific stages', () => {
    // search([...], order='sequence asc', limit=1).
    const generic = stage({ id: 1n, sequence: 30 });
    const specific = stage({ id: 2n, sequence: 10, jobIds: [5n] });
    const other = stage({ id: 3n, sequence: 5, jobIds: [6n] });
    expect(getFirstStage([generic, specific, other], 5n)).toBe(specific);
  });

  test('a sequence tie keeps the input order', () => {
    const first = stage({ id: 1n, sequence: 10 });
    const second = stage({ id: 2n, sequence: 10 });
    expect(getFirstStage([first, second], 5n)).toBe(first);
  });

  test('no stage returns null', () => {
    expect(getFirstStage([], 5n)).toBeNull();
  });

  test('the default data gives every job the generic New stage first', () => {
    // hr_recruitment_data.xml:48-74 declares the generic stages New (0),
    // Qualification (1), First Interview (2), Second Interview (3), Contract
    // Proposal (4) and Contract Signed (5, folded, hired). None sets job_ids,
    // so the job-specific branch never applies and New is the first stage.
    const stages: RecruitmentStageRef[] = [
      { id: 1n, sequence: 0, jobIds: [] },
      { id: 2n, sequence: 1, jobIds: [] },
      { id: 3n, sequence: 2, jobIds: [] },
      { id: 4n, sequence: 3, jobIds: [] },
      { id: 5n, sequence: 4, jobIds: [] },
      { id: 6n, sequence: 5, jobIds: [] },
    ];
    expect(getFirstStage(stages, 42n)).toBe(stages[0]);
  });
});

describe('computeDefaultAddressId (_default_address_id, :16-22)', () => {
  test('uses the last used job address', () => {
    expect(computeDefaultAddressId({ lastUsedJob: { addressId: 4n }, companyPartnerId: 7n })).toBe(
      4n,
    );
  });

  test('a last used job without an address does not fall back', () => {
    // if last_used_address: return last_used_address.address_id
    expect(
      computeDefaultAddressId({ lastUsedJob: { addressId: null }, companyPartnerId: 7n }),
    ).toBeNull();
  });

  test('without a last used job uses the company partner', () => {
    expect(computeDefaultAddressId({ lastUsedJob: null, companyPartnerId: 7n })).toBe(7n);
  });
});

describe('computeSalaryRange (_onchange_salary, :324-327)', () => {
  test('swaps inverted bounds', () => {
    expect(computeSalaryRange({ salaryMin: 30, salaryMax: 10 })).toEqual({
      salaryMin: 10,
      salaryMax: 30,
    });
  });

  test('keeps ordered and equal bounds', () => {
    expect(computeSalaryRange({ salaryMin: 10, salaryMax: 30 })).toEqual({
      salaryMin: 10,
      salaryMax: 30,
    });
    expect(computeSalaryRange({ salaryMin: 10, salaryMax: 10 })).toEqual({
      salaryMin: 10,
      salaryMax: 10,
    });
  });
});
