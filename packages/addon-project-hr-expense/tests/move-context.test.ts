import { describe, expect, test } from 'bun:test';

import { getCompanyPaidMoveCreationContext } from '@odoo/addon-hr-expense';

import { getProjectCompanyPaidMoveCreationContext } from '../index';

// Odoo 20 source: odoo-old/addons/project_hr_expense/models/hr_expense.py.
//   _get_company_paid_move_creation_context :26-27
// No Odoo test covers it; the base hr_expense hook is empty
// (hr_expense/models/hr_expense.py:1739-1744).

describe('getProjectCompanyPaidMoveCreationContext (:26-27)', () => {
  test('it adds project_id False to the base hook', () => {
    expect(getProjectCompanyPaidMoveCreationContext()).toEqual({ project_id: false });
    expect(getProjectCompanyPaidMoveCreationContext()).toEqual({
      ...getCompanyPaidMoveCreationContext(),
      project_id: false,
    });
  });

  test('the base context keys are kept and project_id wins', () => {
    const base = { project_id: 7n, company_id: 3n };
    expect(getProjectCompanyPaidMoveCreationContext(base)).toEqual({
      project_id: false,
      company_id: 3n,
    });
  });

  test('the base context is not mutated', () => {
    const base = { project_id: 7n };
    getProjectCompanyPaidMoveCreationContext(base);
    expect(base).toEqual({ project_id: 7n });
  });
});
