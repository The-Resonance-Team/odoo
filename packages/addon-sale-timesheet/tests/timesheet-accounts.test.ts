import { describe, expect, test } from 'bun:test';

import {
  computeTimesheetAccountId,
  convertSolUom,
  parseDistributionAccountIds,
  planTimesheetAccounts,
} from '../index';
import type { TimesheetAccountsInput } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// _timesheet_convert_sol_uom :262-265, _timesheet_preprocess_get_accounts
// :271-300, _timesheet_postprocess :302-308.

const hour = { id: 1n, factor: 1 };
const day = { id: 2n, factor: 8 };

describe('parseDistributionAccountIds', () => {
  test('the first distribution key becomes account ids', () => {
    expect(parseDistributionAccountIds('3,4')).toEqual([3n, 4n]);
    expect(parseDistributionAccountIds('')).toEqual([]);
    expect(parseDistributionAccountIds(null)).toEqual([]);
  });
});

describe('planTimesheetAccounts (_timesheet_preprocess_get_accounts, :271-300)', () => {
  const base: TimesheetAccountsInput = {
    distribution: '2,3',
    soLineName: 'Consulting',
    accounts: [
      { id: 2n, planColumnName: 'account_id' },
      { id: 3n, planColumnName: 'plan2_id' },
    ],
    projectAccountId: 1n,
    mandatoryPlans: [{ columnName: 'plan2_id', name: 'Plan B' }],
    planFnames: ['account_id', 'plan2_id'],
  };

  // Odoo case: test_timesheet_get_accounts_from_sol
  // (test_sale_timesheet.py:1570-...).
  test('the distribution accounts are placed on their plan columns', () => {
    expect(planTimesheetAccounts(base)).toEqual({
      kind: 'accounts',
      accountIdPerFname: { account_id: 2n, plan2_id: 3n },
    });
  });

  test('an empty distribution or account set falls back on the base', () => {
    expect(planTimesheetAccounts({ ...base, distribution: null })).toEqual({ kind: 'fallback' });
    expect(planTimesheetAccounts({ ...base, accounts: [] })).toEqual({ kind: 'fallback' });
  });

  // Odoo case: test_timesheet_get_accounts_from_sol_with_fallback_on_project_accounts.
  test('only the project main account falls back on the project accounts', () => {
    expect(
      planTimesheetAccounts({
        ...base,
        accounts: [{ id: 1n, planColumnName: 'account_id' }],
      }),
    ).toEqual({ kind: 'fallback' });
  });

  // Odoo case: test_mandatory_plan_timesheet_applicability_from_sol expects a
  // ValidationError when a mandatory timesheet plan is missing.
  test('a missing mandatory plan is reported with Odoo message', () => {
    const result = planTimesheetAccounts({
      ...base,
      accounts: [{ id: 2n, planColumnName: 'account_id' }],
      mandatoryPlans: [
        { columnName: 'account_id', name: 'Project' },
        { columnName: 'plan2_id', name: 'Plan B' },
      ],
    });
    expect(result.kind).toBe('missing-plans');
    if (result.kind === 'missing-plans') {
      expect(result.missingPlanNames).toEqual(['Plan B']);
      expect(result.message).toBe(
        "'['Plan B']' analytic plan(s) required on the analytic distribution of the sale order item 'Consulting' linked to the timesheet.",
      );
    }
  });

  test('the main account plan is never mandatory here', () => {
    const result = planTimesheetAccounts({
      ...base,
      mandatoryPlans: [{ columnName: 'account_id', name: 'Project' }],
    });
    expect(result.kind).toBe('accounts');
  });

  test('every plan column is initialized to null', () => {
    const result = planTimesheetAccounts({
      ...base,
      accounts: [{ id: 2n, planColumnName: 'account_id' }],
      planFnames: ['account_id', 'plan2_id', 'plan3_id'],
      mandatoryPlans: [],
    });
    expect(result).toEqual({
      kind: 'accounts',
      accountIdPerFname: { account_id: 2n, plan2_id: null, plan3_id: null },
    });
  });
});

describe('computeTimesheetAccountId (_timesheet_postprocess, :302-308)', () => {
  test('a written sale line fills a missing account from the project', () => {
    expect(
      computeTimesheetAccountId({
        soLineWritten: true,
        timesheetAccountId: null,
        projectAccountId: 5n,
      }),
    ).toBe(5n);
    expect(
      computeTimesheetAccountId({
        soLineWritten: true,
        timesheetAccountId: 6n,
        projectAccountId: 5n,
      }),
    ).toBe(6n);
    expect(
      computeTimesheetAccountId({
        soLineWritten: false,
        timesheetAccountId: null,
        projectAccountId: 5n,
      }),
    ).toBeNull();
  });
});

describe('convertSolUom (_timesheet_convert_sol_uom, :262-265)', () => {
  test('converts to the target unit and rounds to 2 digits', () => {
    expect(convertSolUom({ productUomQty: 2, productUom: day, toUom: hour, digits: 2 })).toBe(16);
    expect(convertSolUom({ productUomQty: 1 / 3, productUom: hour, toUom: day, digits: 2 })).toBe(
      0.04,
    );
  });
});
