import { describe, expect, test } from 'bun:test';

import {
  computeBillableTime,
  computeNonBillableTime,
  computeTimesheetMargin,
  computeTimesheetRevenue,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/report/
// timesheets_analysis_report.py _table_sql :24-38, _select :40-61.
// Odoo cases: test_sale_timesheet_report.py.

describe('computeTimesheetRevenue (timesheet_revenues)', () => {
  const base = {
    hasOrder: true,
    serviceType: 'timesheet',
    invoicePolicy: 'delivery',
    unitAmount: 1,
    priceSubtotal: 0,
    productUomQty: 0,
    priceUnit: 100,
    saleLineUomFactor: 1,
    timesheetUomFactor: 1,
  };

  // Odoo case: test_timesheet_report_measures_time_and_material: 3h at 100.
  test('a delivered service bills the time at the unit price', () => {
    expect(computeTimesheetRevenue({ ...base, unitAmount: 3 })).toBe(300);
  });

  // Odoo case: test_timesheet_report_measures_prepaid_service: 2h at
  // 360 / 4.
  test('an ordered service spreads the untaxed total over the ordered quantity', () => {
    expect(
      computeTimesheetRevenue({
        ...base,
        invoicePolicy: 'order',
        unitAmount: 2,
        priceSubtotal: 360,
        productUomQty: 4,
      }),
    ).toBe(180);
  });

  // Odoo case: test_timesheet_report_uom_difference: 24h timesheeted on a
  // 3-day line at 10/day gives 30.
  test('the sale line UoM and the timesheet UoM are taken into account', () => {
    expect(
      computeTimesheetRevenue({
        ...base,
        invoicePolicy: 'order',
        unitAmount: 24,
        priceSubtotal: 30,
        productUomQty: 3,
        saleLineUomFactor: 8,
        timesheetUomFactor: 1,
      }),
    ).toBe(30);
  });

  // Odoo case: test_timesheet_report_fixed_price_rounding: 2 days at 800
  // with 10% discount, 1 hour timesheeted gives 90.
  test('a day-priced fixed service with a discount', () => {
    expect(
      computeTimesheetRevenue({
        ...base,
        invoicePolicy: 'order',
        unitAmount: 1,
        priceSubtotal: 1440,
        productUomQty: 2,
        saleLineUomFactor: 8,
        timesheetUomFactor: 1,
      }),
    ).toBe(90);
  });

  // Odoo cases: test_timesheet_report_measures_manual_service and
  // ..._milestone_service: no timesheet revenue.
  test('manual and milestone services generate no revenue', () => {
    expect(computeTimesheetRevenue({ ...base, serviceType: 'manual' })).toBe(0);
    expect(computeTimesheetRevenue({ ...base, serviceType: 'milestones' })).toBe(0);
  });

  // Odoo case: test_timesheet_report_measures_non_billable: no order.
  test('a timesheet without an order generates no revenue', () => {
    expect(computeTimesheetRevenue({ ...base, hasOrder: false })).toBe(0);
  });

  test('a zero UoM factor is a division error', () => {
    expect(() => computeTimesheetRevenue({ ...base, saleLineUomFactor: 0 })).toThrow();
    expect(() => computeTimesheetRevenue({ ...base, timesheetUomFactor: 0 })).toThrow();
  });
});

describe('billable and non-billable time (:32, :53)', () => {
  // Odoo case: test_timesheet_report_measures_non_billable: 4h are all
  // non-billable without an order.
  test('the time linked to an order is billable', () => {
    expect(computeBillableTime({ hasOrder: true, unitAmount: 3 })).toBe(3);
    expect(computeBillableTime({ hasOrder: false, unitAmount: 4 })).toBe(0);
    expect(computeNonBillableTime({ unitAmount: 4, billableTime: 0 })).toBe(4);
    expect(computeNonBillableTime({ unitAmount: 3, billableTime: 3 })).toBe(0);
  });
});

describe('computeTimesheetMargin (margin)', () => {
  // Odoo case: test_timesheet_report_measures_time_and_material: 300 of
  // revenues minus 45 of costs.
  test('revenues plus the cost amount', () => {
    expect(computeTimesheetMargin({ timesheetRevenues: 300, amount: -45 })).toBe(255);
    expect(computeTimesheetMargin({ timesheetRevenues: 0, amount: -180 })).toBe(-180);
  });
});
