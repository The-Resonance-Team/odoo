import { describe, expect, test } from 'bun:test';

import {
  checkProjectCompanyConsistency,
  checkProjectStageCompany,
  computeAccountCompanyId,
  computeCompanyOnchange,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py
//   _onchange_company_id :248-258, _inverse_company_id :355-376,
//   _ensure_stage_has_same_company :881-893.
// Odoo cases: project/tests/test_multicompany.py
// (test_analytic_account_company_consistency) and
// test_project_stage_multicompany.py (stage/company moves).

describe('checkProjectCompanyConsistency (project_project.py:355-376)', () => {
  const account = { companyId: 2n, projectCount: 1, hasLines: false };

  test('a project company different from the customer company is refused', () => {
    expect(
      checkProjectCompanyConsistency({
        companyId: 2n,
        partnerCompanyId: 3n,
        account: null,
      }),
    ).toEqual({ code: 'partner_company_mismatch' });
  });

  test('a matching customer company passes', () => {
    expect(
      checkProjectCompanyConsistency({
        companyId: 2n,
        partnerCompanyId: 2n,
        account: null,
      }),
    ).toBeNull();
  });

  test('an account with analytic lines locks its company', () => {
    expect(
      checkProjectCompanyConsistency({
        companyId: 3n,
        partnerCompanyId: null,
        account: { ...account, hasLines: true },
      }),
    ).toEqual({ code: 'account_company_locked', reason: 'analytic_lines' });
  });

  test('an account shared by several projects locks its company', () => {
    expect(
      checkProjectCompanyConsistency({
        companyId: 3n,
        partnerCompanyId: null,
        account: { ...account, projectCount: 2 },
      }),
    ).toEqual({ code: 'account_company_locked', reason: 'multiple_projects' });
  });

  test('the same company as the account is always allowed', () => {
    expect(
      checkProjectCompanyConsistency({
        companyId: 2n,
        partnerCompanyId: null,
        account: { ...account, projectCount: 2, hasLines: true },
      }),
    ).toBeNull();
  });

  test('an account without company does not lock anything', () => {
    expect(
      checkProjectCompanyConsistency({
        companyId: 3n,
        partnerCompanyId: null,
        account: { companyId: null, projectCount: 2, hasLines: true },
      }),
    ).toBeNull();
  });
});

describe('computeAccountCompanyId (project_project.py:375-376)', () => {
  test('the project company, else the customer company', () => {
    expect(computeAccountCompanyId(2n, 3n)).toBe(2n);
    expect(computeAccountCompanyId(null, 3n)).toBe(3n);
    expect(computeAccountCompanyId(null, null)).toBeNull();
  });
});

describe('checkProjectStageCompany (project_project.py:881-893)', () => {
  test('a stage without company is always valid', () => {
    expect(checkProjectStageCompany({ projectCompanyId: 1n, stageCompanyId: null })).toBeNull();
  });

  test('the same company is valid', () => {
    expect(checkProjectStageCompany({ projectCompanyId: 1n, stageCompanyId: 1n })).toBeNull();
  });

  test('another stage company is refused', () => {
    // test_project_stage_multicompany.py:test_move_linked_project_stage_other_company
    expect(checkProjectStageCompany({ projectCompanyId: 1n, stageCompanyId: 2n })).toEqual({
      code: 'project_company_mismatch',
      projectCompanyId: 1n,
      stageCompanyId: 2n,
    });
  });

  test('a stage company on a project without company is refused', () => {
    // test_project_stage_multicompany.py:test_move_project_stage_other_company
    expect(checkProjectStageCompany({ projectCompanyId: null, stageCompanyId: 2n })).toEqual({
      code: 'project_has_no_company',
      stageCompanyId: 2n,
    });
  });
});

describe('computeCompanyOnchange (project_project.py:248-258)', () => {
  const base = {
    hasStageGroup: true,
    stageCompanyId: 2n,
    companyId: 1n,
    userId: null,
    userCompanyIds: [],
  };

  test('a stage of another company is reset', () => {
    expect(computeCompanyOnchange(base)).toEqual({ resetStage: true, clearUser: false });
  });

  test('a stage without company is kept', () => {
    expect(computeCompanyOnchange({ ...base, stageCompanyId: null }).resetStage).toBe(false);
  });

  test('without the stage group the stage is kept', () => {
    expect(computeCompanyOnchange({ ...base, hasStageGroup: false }).resetStage).toBe(false);
  });

  test('a manager outside the new company is cleared', () => {
    expect(
      computeCompanyOnchange({ ...base, stageCompanyId: 1n, userId: 5n, userCompanyIds: [2n] }),
    ).toEqual({ resetStage: false, clearUser: true });
  });

  test('a manager inside the new company is kept', () => {
    expect(
      computeCompanyOnchange({ ...base, stageCompanyId: 1n, userId: 5n, userCompanyIds: [1n] }),
    ).toEqual({ resetStage: false, clearUser: false });
  });

  test('no company never clears the manager', () => {
    expect(
      computeCompanyOnchange({
        ...base,
        companyId: null,
        stageCompanyId: null,
        userId: 5n,
        userCompanyIds: [],
      }).clearUser,
    ).toBe(false);
  });
});
