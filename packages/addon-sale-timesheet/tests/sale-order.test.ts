import { describe, expect, test } from 'bun:test';

import {
  computeShowHoursRecordedButton,
  computeTimesheetCounts,
  computeTimesheetTotalDuration,
  getOrderWithValidServiceProduct,
  getPrepaidServiceLinesToUpsell,
  planUpsellActivity,
  selectDefaultSaleLine,
  selectUpsellableOrders,
  shouldComputeUpsellOnInvoiceStatus,
  shouldResetUpsellWarning,
} from '../index';
import type { PrepaidLineRef } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/sale_order.py
// _compute_timesheet_count :18-30, _compute_timesheet_total_duration :32-46,
// _compute_field_value :48-68, _compute_show_hours_recorded_button :70-73,
// _get_order_with_valid_service_product :81-91,
// _get_prepaid_service_lines_to_upsell :93-110, action_view_timesheet :112-119,
// _reset_has_displayed_warning_upsell_order_lines :146-150.

const hour = { id: 1n, factor: 1 };
const day = { id: 2n, factor: 8 };

describe('computeTimesheetCounts (_compute_timesheet_count, :18-30)', () => {
  test('counts the timesheets per order', () => {
    expect([...computeTimesheetCounts([1n, 2n, 1n])]).toEqual([
      [1n, 2],
      [2n, 1],
    ]);
  });
});

describe('computeTimesheetTotalDuration (:32-46)', () => {
  // Odoo case: test_timesheet_hours_delivered_rounding (test_sale_service.py)
  // compares the SO and invoice durations with the delivered quantity.
  test('converts with HALF-UP then rounds to the unit', () => {
    expect(
      computeTimesheetTotalDuration({
        unitAmountSum: 8.5,
        projectTimeUom: hour,
        encodeUom: hour,
        digits: 0,
      }),
    ).toBe(9);
    expect(
      computeTimesheetTotalDuration({
        unitAmountSum: 2,
        projectTimeUom: day,
        encodeUom: hour,
        digits: 2,
      }),
    ).toBe(16);
  });
});

describe('upsell invoice status (:48-68)', () => {
  test('only the invoice status is handled, unless the automation is skipped', () => {
    expect(
      shouldComputeUpsellOnInvoiceStatus({
        fieldName: 'invoice_status',
        mailActivityAutomationSkip: false,
      }),
    ).toBe(true);
    expect(
      shouldComputeUpsellOnInvoiceStatus({
        fieldName: 'invoice_status',
        mailActivityAutomationSkip: true,
      }),
    ).toBe(false);
    expect(
      shouldComputeUpsellOnInvoiceStatus({
        fieldName: 'amount_total',
        mailActivityAutomationSkip: false,
      }),
    ).toBe(false);
  });

  test('only confirmed orders with a salesperson or partner user are upsellable', () => {
    const orders = [
      { id: 1n, state: 'sale', salespersonId: 1n, partnerUserId: null },
      { id: 2n, state: 'sale', salespersonId: null, partnerUserId: 2n },
      { id: 3n, state: 'draft', salespersonId: 1n, partnerUserId: null },
      { id: 4n, state: 'sale', salespersonId: null, partnerUserId: null },
      { id: null, state: 'sale', salespersonId: 1n, partnerUserId: null },
    ];
    expect(selectUpsellableOrders(orders).map((order) => order.id)).toEqual([1n, 2n]);
  });

  test('the activity is created once and the lines are flagged', () => {
    expect(planUpsellActivity([])).toEqual({ createActivity: false, markDisplayedLineIds: [] });
    expect(planUpsellActivity([4n, 5n])).toEqual({
      createActivity: true,
      markDisplayedLineIds: [4n, 5n],
    });
  });
});

describe('computeShowHoursRecordedButton (_compute_show_hours_recorded_button, :70-73)', () => {
  // Odoo case: test_compute_show_timesheet_button (test_sale_service.py).
  test('recorded timesheets or a project with a valid service product', () => {
    const base = {
      timesheetCount: 0,
      projectCount: 0,
      orderId: 1n,
      validServiceProductOrderIds: [1n],
    };
    expect(computeShowHoursRecordedButton(base)).toBe(false);
    expect(computeShowHoursRecordedButton({ ...base, timesheetCount: 2 })).toBe(true);
    expect(computeShowHoursRecordedButton({ ...base, projectCount: 1 })).toBe(true);
    expect(
      computeShowHoursRecordedButton({ ...base, projectCount: 1, validServiceProductOrderIds: [] }),
    ).toBe(false);
  });
});

describe('getOrderWithValidServiceProduct (:81-91)', () => {
  // Odoo case: test_compute_project_and_task_button_with_ts
  // (test_sale_service.py): a delivered timesheet product is a valid service.
  test('keeps service lines that are not manual/milestone on delivery', () => {
    expect(
      getOrderWithValidServiceProduct([
        { orderId: 1n, isServiceLine: true, serviceType: 'timesheet', invoicePolicy: 'delivery' },
        { orderId: 1n, isServiceLine: true, serviceType: 'milestones', invoicePolicy: 'delivery' },
        { orderId: 1n, isServiceLine: true, serviceType: 'manual', invoicePolicy: 'delivery' },
        { orderId: 1n, isServiceLine: true, serviceType: 'manual', invoicePolicy: 'order' },
        { orderId: 2n, isServiceLine: true, serviceType: 'manual', invoicePolicy: 'delivery' },
        { orderId: 3n, isServiceLine: false, serviceType: 'timesheet', invoicePolicy: 'delivery' },
      ]),
    ).toEqual([1n]);
  });
});

describe('getPrepaidServiceLinesToUpsell (:93-110)', () => {
  const line = (values: Partial<PrepaidLineRef> = {}): PrepaidLineRef => ({
    id: 1n,
    isService: true,
    invoiceStatus: 'to invoice',
    hasDisplayedWarningUpsell: false,
    servicePolicy: 'ordered_prepaid',
    qtyDelivered: 11,
    productUomQty: 10,
    serviceUpsellThreshold: null,
    ...values,
  });

  // Odoo cases: test_display_upsell_warning, ..._when_invoiced,
  // ..._multiple_times, ..._incremental_timesheets (test_upsell_warning.py).
  test('a prepaid line over its threshold is selected', () => {
    expect(getPrepaidServiceLinesToUpsell({ lines: [line()], precision: 2 })).toHaveLength(1);
    expect(
      getPrepaidServiceLinesToUpsell({ lines: [line({ qtyDelivered: 10 })], precision: 2 }),
    ).toHaveLength(0);
    expect(
      getPrepaidServiceLinesToUpsell({
        lines: [line({ serviceUpsellThreshold: 2 })],
        precision: 2,
      }),
    ).toHaveLength(0);
    expect(
      getPrepaidServiceLinesToUpsell({
        lines: [line({ serviceUpsellThreshold: 0.9 })],
        precision: 2,
      }),
    ).toHaveLength(1);
  });

  test('invoiced, flagged, non-service and non-prepaid lines are excluded', () => {
    const excluded = [
      line({ invoiceStatus: 'invoiced' }),
      line({ hasDisplayedWarningUpsell: true }),
      line({ isService: false }),
      line({ servicePolicy: 'delivered_timesheet' }),
    ];
    expect(getPrepaidServiceLinesToUpsell({ lines: excluded, precision: 2 })).toHaveLength(0);
  });
});

describe('selectDefaultSaleLine (:112-119)', () => {
  test('the first prepaid or delivered timesheet service line', () => {
    expect(
      selectDefaultSaleLine([
        { id: 1n, isService: true, servicePolicy: 'manual' },
        { id: 2n, isService: true, servicePolicy: 'ordered_prepaid' },
        { id: 3n, isService: true, servicePolicy: 'delivered_timesheet' },
      ]),
    ).toBe(2n);
  });

  test('no matching line gives no default', () => {
    expect(
      selectDefaultSaleLine([{ id: 1n, isService: false, servicePolicy: 'ordered_prepaid' }]),
    ).toBeNull();
    expect(selectDefaultSaleLine([])).toBeNull();
  });
});

describe('shouldResetUpsellWarning (:146-150)', () => {
  // Odoo case: test_display_upsell_warning_multiple_times: updating the ordered
  // quantity to the delivered one resets the warning.
  test('clears the flag when delivered equals ordered', () => {
    const base = {
      hasDisplayedWarningUpsell: true,
      hasProductUom: true,
      qtyDelivered: 10,
      productUomQty: 10,
      precision: 2,
    };
    expect(shouldResetUpsellWarning(base)).toBe(true);
    expect(shouldResetUpsellWarning({ ...base, qtyDelivered: 9 })).toBe(false);
    expect(shouldResetUpsellWarning({ ...base, hasDisplayedWarningUpsell: false })).toBe(false);
    expect(shouldResetUpsellWarning({ ...base, hasProductUom: false })).toBe(false);
  });
});
