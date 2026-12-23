import { describe, expect, test } from 'bun:test';

import {
  getEmployeeDefaultCompanyId,
  selectFutureTimesheetsForDeparture,
  selectPostInitProducts,
  selectPostInitTimesheets,
  shouldMarkSoLineEdited,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/
// static/src/components/so_line_field/so_line_field.js :18-29,
// __init__.py _sale_timesheet_post_init :24-43,
// models/hr_employee.py default_get :8-14,
// models/hr_employee_departure.py _get_future_timesheets :8-12.

describe('shouldMarkSoLineEdited (so_line_field.js:18-29)', () => {
  // Odoo case: so_line_field.test.js "Check whether so_line_field widget
  // works as intended in form view" asserts is_so_line_edited is saved.
  test('a changed sale line on an unedited timesheet is flagged', () => {
    expect(
      shouldMarkSoLineEdited({ isSoLineEdited: false, oldSoLineId: 1n, newSoLineId: 2n }),
    ).toBe(true);
    expect(shouldMarkSoLineEdited({ isSoLineEdited: true, oldSoLineId: 1n, newSoLineId: 2n })).toBe(
      false,
    );
    expect(
      shouldMarkSoLineEdited({ isSoLineEdited: false, oldSoLineId: 1n, newSoLineId: 1n }),
    ).toBe(false);
  });
});

describe('selectPostInitProducts (_sale_timesheet_post_init, :24-43)', () => {
  const base = {
    type: 'service',
    serviceTracking: 'no',
    invoicePolicy: 'order',
    serviceType: 'manual',
  };

  test('manual ordered services with project tracking become timesheets', () => {
    for (const serviceTracking of [
      'no',
      'task_global_project',
      'task_in_project',
      'project_only',
    ]) {
      expect(selectPostInitProducts({ ...base, serviceTracking })).toBe(true);
    }
  });

  test('other products are untouched', () => {
    expect(selectPostInitProducts({ ...base, type: 'consu' })).toBe(false);
    expect(selectPostInitProducts({ ...base, serviceTracking: 'task_in_project_x' })).toBe(false);
    expect(selectPostInitProducts({ ...base, invoicePolicy: 'delivery' })).toBe(false);
    expect(selectPostInitProducts({ ...base, serviceType: 'timesheet' })).toBe(false);
  });
});

describe('selectPostInitTimesheets (_sale_timesheet_post_init)', () => {
  test('other cost and revenue timesheets on a project are recomputed', () => {
    expect(selectPostInitTimesheets({ billableType: '30_other_costs', hasProject: true })).toBe(
      true,
    );
    expect(selectPostInitTimesheets({ billableType: '11_other_revenues', hasProject: true })).toBe(
      true,
    );
    expect(selectPostInitTimesheets({ billableType: '30_other_costs', hasProject: false })).toBe(
      false,
    );
    expect(selectPostInitTimesheets({ billableType: '04_billable_time', hasProject: true })).toBe(
      false,
    );
  });
});

describe('getEmployeeDefaultCompanyId (hr_employee.py:8-14)', () => {
  test('the project company context wins', () => {
    expect(getEmployeeDefaultCompanyId({ contextProjectCompanyId: 2n, resultCompanyId: 1n })).toBe(
      2n,
    );
    expect(
      getEmployeeDefaultCompanyId({ contextProjectCompanyId: null, resultCompanyId: 1n }),
    ).toBe(1n);
  });
});

describe('selectFutureTimesheetsForDeparture (hr_employee_departure.py:8-12)', () => {
  // Odoo case: test_archive_employee_with_invoiced_timesheet
  // (test_sale_timesheet.py): posted future timesheets are kept.
  test('posted invoices are excluded from the departure cleanup', () => {
    expect(
      selectFutureTimesheetsForDeparture([
        { id: 1n, reinvoiceMoveState: null },
        { id: 2n, reinvoiceMoveState: 'posted' },
        { id: 3n, reinvoiceMoveState: 'draft' },
      ]).map((timesheet) => timesheet.id),
    ).toEqual([1n, 3n]);
  });
});
