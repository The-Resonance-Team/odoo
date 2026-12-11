import { describe, expect, test } from 'bun:test';

import {
  checkAllowTimesheet,
  needsAnalyticAccountOnTemplateToggle,
  selectAnalyticAccountVals,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/project_project.py
//   _check_allow_timesheet :139-147,
//   _get_processed_analytic_account_vals :252-266,
//   _toggle_template_mode :278-281.
// Odoo cases: hr_timesheet/tests/test_project_template.py:5-65
// (template projects keep no analytic account, a template converted back to a
// regular project with timesheets gets one).

describe('checkAllowTimesheet (_check_allow_timesheet, :139-147)', () => {
  const values = {
    allowTimesheets: true,
    accountId: null,
    isTemplate: false,
    projectPlanName: 'Projects',
  };

  test('a project with timesheets and no analytic account is refused', () => {
    expect(checkAllowTimesheet(values)).toBe(
      "To use the timesheets feature, you need an analytic account for your project. Please set one up in the plan 'Projects' or turn off the timesheets feature.",
    );
  });

  test('an account, a template or disabled timesheets pass', () => {
    expect(checkAllowTimesheet({ ...values, accountId: 4n })).toBeNull();
    expect(checkAllowTimesheet({ ...values, isTemplate: true })).toBeNull();
    expect(checkAllowTimesheet({ ...values, allowTimesheets: false })).toBeNull();
  });
});

describe('selectAnalyticAccountVals (_get_processed_analytic_account_vals, :252-266)', () => {
  test('selects values that enable timesheets without an account', () => {
    const first = { name: 'First', allow_timesheets: true };
    const second = { name: 'Second', allow_timesheets: true, account_id: 4n };
    expect(selectAnalyticAccountVals([first, second], {})).toEqual([first]);
  });

  test('a dict value wins over the default, even when falsy', () => {
    // Python dict.get: an explicit False is not replaced by a True default.
    expect(
      selectAnalyticAccountVals([{ allow_timesheets: false }], { allow_timesheets: true }),
    ).toEqual([]);
    expect(selectAnalyticAccountVals([{}], { allow_timesheets: true })).toEqual([{}]);
  });

  test('a template or an existing account is not selected', () => {
    expect(selectAnalyticAccountVals([{ allow_timesheets: true, is_template: true }], {})).toEqual(
      [],
    );
    expect(selectAnalyticAccountVals([{ allow_timesheets: true, account_id: 4n }], {})).toEqual([]);
    expect(selectAnalyticAccountVals([{ allow_timesheets: true }], { account_id: 4n })).toEqual([]);
  });

  test('returns the same dicts so the caller can write the account id', () => {
    const vals = { name: 'First', allow_timesheets: true };
    const selected = selectAnalyticAccountVals([vals], {});
    expect(selected[0]).toBe(vals);
  });
});

describe('needsAnalyticAccountOnTemplateToggle (_toggle_template_mode, :278-281)', () => {
  test('a regular project with timesheets and no account needs one', () => {
    // test_convert_project_template_into_regular_project_analytics: the
    // converted template gets an analytic account.
    expect(
      needsAnalyticAccountOnTemplateToggle({
        isTemplate: false,
        allowTimesheets: true,
        accountId: null,
      }),
    ).toBe(true);
  });

  test('a template, an account or disabled timesheets do not', () => {
    expect(
      needsAnalyticAccountOnTemplateToggle({
        isTemplate: true,
        allowTimesheets: true,
        accountId: null,
      }),
    ).toBe(false);
    expect(
      needsAnalyticAccountOnTemplateToggle({
        isTemplate: false,
        allowTimesheets: true,
        accountId: 4n,
      }),
    ).toBe(false);
    expect(
      needsAnalyticAccountOnTemplateToggle({
        isTemplate: false,
        allowTimesheets: false,
        accountId: null,
      }),
    ).toBe(false);
  });
});
