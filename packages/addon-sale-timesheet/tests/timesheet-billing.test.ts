import { describe, expect, test } from 'bun:test';

import {
  computeCategoryReport,
  computeProjectBillableType,
  getInvoicedLineDeleteError,
  getInvoicedLineWriteError,
  getRestrictedFieldsWhenInvoiced,
  getTimesheetsToMerge,
  isNotBilled,
  isReadonlyTimesheet,
  isSoLineEditedWriteValue,
  isUpdatableTimesheet,
  TIMESHEET_DELETE_ERROR,
  TIMESHEET_WRITE_ERROR,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// _compute_project_billable_type :50-71, _compute_category_report :73-79,
// _is_readonly :113-115, _is_not_billed :117-119,
// _restricted_fields_when_invoiced :124-125, _get_invoiced_line_write_error
// :127-130, _get_invoiced_line_delete_error :132-135, write :137-143,
// _get_timesheets_to_merge :225-227, _is_updatable_timesheet :268-269.

describe('computeProjectBillableType (_compute_project_billable_type, :50-71)', () => {
  const base = {
    hasProject: true,
    soLineId: 1n,
    projectBillingType: 'not_billable' as const,
    soLineProductType: 'service',
    soLineInvoicePolicy: 'delivery',
    soLineServiceType: 'timesheet',
  };

  // Odoo case: test_timesheet_delivery (test_sale_timesheet.py:263-...)
  // expects '04_billable_time' for a delivered timesheet product.
  test('a delivered timesheet is billable time', () => {
    expect(computeProjectBillableType(base)).toBe('04_billable_time');
  });

  // Odoo case: test_timesheet_order expects '02_billable_fixed' for an
  // ordered product.
  test('an ordered service is billable fixed', () => {
    expect(computeProjectBillableType({ ...base, soLineInvoicePolicy: 'order' })).toBe(
      '02_billable_fixed',
    );
  });

  // Odoo case: test_timesheet_manual expects '08_billable_manual'.
  test('a delivered manual service is billable manual', () => {
    expect(computeProjectBillableType({ ...base, soLineServiceType: 'manual' })).toBe(
      '08_billable_manual',
    );
  });

  test('a delivered milestone service is billable milestones', () => {
    expect(computeProjectBillableType({ ...base, soLineServiceType: 'milestones' })).toBe(
      '06_billable_milestones',
    );
  });

  test('another delivered service type is billable fixed', () => {
    expect(computeProjectBillableType({ ...base, soLineServiceType: 'other' })).toBe(
      '02_billable_fixed',
    );
  });

  // Odoo case: test_billable_type_of_project_billed_manually
  // (test_sale_timesheet.py:517-...).
  test('no sale line follows the project billing type', () => {
    expect(
      computeProjectBillableType({ ...base, soLineId: null, projectBillingType: 'manually' }),
    ).toBe('08_billable_manual');
    expect(
      computeProjectBillableType({ ...base, soLineId: null, projectBillingType: 'not_billable' }),
    ).toBe('09_non_billable');
  });

  test('a non-service product has no billable type', () => {
    expect(computeProjectBillableType({ ...base, soLineProductType: 'consu' })).toBeNull();
  });

  test('a line without a project keeps the base compute', () => {
    expect(computeProjectBillableType({ ...base, hasProject: false })).toBeUndefined();
  });
});

describe('computeCategoryReport (_compute_category_report, :73-79)', () => {
  test('a timesheet on a project is a cost', () => {
    expect(computeCategoryReport(true, 'revenues')).toBe('costs');
    expect(computeCategoryReport(false, 'revenues')).toBe('revenues');
  });
});

describe('isNotBilled (_is_not_billed, :117-119)', () => {
  // Odoo case: test_take_into_account_invoicing_app_legacy
  // (test_project_billing.py:...).
  test('no invoice or a cancelled non-legacy one counts as not billed', () => {
    expect(isNotBilled(null)).toBe(true);
    expect(isNotBilled({ state: 'cancel', paymentState: 'paid' })).toBe(true);
    expect(isNotBilled({ state: 'cancel', paymentState: 'invoicing_legacy' })).toBe(false);
    expect(isNotBilled({ state: 'posted', paymentState: 'paid' })).toBe(false);
    expect(isNotBilled({ state: 'draft', paymentState: null })).toBe(false);
  });
});

describe('readonly and updatable (:113-115, :268-269)', () => {
  test('billed timesheets are readonly and not updatable', () => {
    expect(isReadonlyTimesheet({ baseIsReadonly: false, isNotBilled: false })).toBe(true);
    expect(isReadonlyTimesheet({ baseIsReadonly: true, isNotBilled: true })).toBe(true);
    expect(isReadonlyTimesheet({ baseIsReadonly: false, isNotBilled: true })).toBe(false);
    expect(isUpdatableTimesheet({ baseIsUpdatable: true, isNotBilled: false })).toBe(false);
    expect(isUpdatableTimesheet({ baseIsUpdatable: false, isNotBilled: true })).toBe(false);
    expect(isUpdatableTimesheet({ baseIsUpdatable: true, isNotBilled: true })).toBe(true);
  });
});

describe('invoiced line guards (:124-135)', () => {
  test('the timesheet fields are restricted on top of the base ones', () => {
    expect(getRestrictedFieldsWhenInvoiced(['unit_amount'])).toEqual([
      'unit_amount',
      'employee_id',
      'project_id',
      'task_id',
    ]);
  });

  test('a timesheet on a project gets the timesheet messages', () => {
    expect(getInvoicedLineWriteError({ hasProject: true, baseError: 'base' })).toBe(
      TIMESHEET_WRITE_ERROR,
    );
    expect(getInvoicedLineWriteError({ hasProject: false, baseError: 'base' })).toBe('base');
    expect(getInvoicedLineDeleteError({ hasAnyProject: true, baseError: 'base' })).toBe(
      TIMESHEET_DELETE_ERROR,
    );
    expect(getInvoicedLineDeleteError({ hasAnyProject: false, baseError: 'base' })).toBe('base');
  });
});

describe('isSoLineEditedWriteValue (write, :137-143)', () => {
  // Odoo case: test_remove_so_line_upon_change_project
  // (test_sale_timesheet.py:...): a non-billable project clears the flag.
  test('a non-billable project clears the manual edition flag', () => {
    expect(isSoLineEditedWriteValue({ hasProject: true, projectAllowBillable: false })).toBe(false);
    expect(
      isSoLineEditedWriteValue({ hasProject: true, projectAllowBillable: true }),
    ).toBeUndefined();
    expect(
      isSoLineEditedWriteValue({ hasProject: false, projectAllowBillable: false }),
    ).toBeUndefined();
  });
});

describe('getTimesheetsToMerge (_get_timesheets_to_merge, :225-227)', () => {
  test('posted lines are excluded', () => {
    const lines = [
      { id: 1n, reinvoiceMoveState: null },
      { id: 2n, reinvoiceMoveState: 'draft' },
      { id: 3n, reinvoiceMoveState: 'posted' },
      { id: 4n, reinvoiceMoveState: 'cancel' },
    ];
    expect(getTimesheetsToMerge(lines).map((line) => line.id)).toEqual([1n, 2n, 4n]);
  });
});
