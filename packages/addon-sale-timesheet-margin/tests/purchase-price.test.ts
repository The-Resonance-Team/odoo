import { describe, expect, test } from 'bun:test';

import {
  computeTimesheetCostByLine,
  computeTimesheetPurchasePrice,
  isServiceNonTimesheetLine,
  isTimesheetPurchasePriceLine,
  NON_TIMESHEET_SERVICE_POLICIES,
  partitionPurchasePriceLines,
  PURCHASE_PRICE_COMPUTE_DEPENDS,
  TIMESHEET_QTY_DELIVERED_METHOD,
} from '../index';

import type { PurchasePriceLine, SolCurrencyConversionFields } from '../index';
import type { UnitOfMeasure } from '@odoo/addon-uom';

// Odoo 20 source: odoo-old/addons/sale_timesheet_margin/
// models/sale_order_line.py (pinned 67611077d3ee). Cases cite the Odoo test
// under tests/test_sale_timesheet_margin.py where one exists.
// uom.product_uom_hour is the reference unit (factor 1) and
// uom.product_uom_day is 8 hours (relative factor 8).

const hour: UnitOfMeasure = { id: 1n, factor: 1 };
const day: UnitOfMeasure = { id: 2n, factor: 8 };
const digits = 2;

const noConversion: SolCurrencyConversionFields = {
  fromCurrencyId: 1n,
  lineCurrencyId: 1n,
  orderCurrencyId: 1n,
  rateRows: [],
  rootCompanyId: 1n,
  orderDate: '2026-01-01',
};

function makeLine(overrides: Partial<PurchasePriceLine> = {}): PurchasePriceLine {
  return {
    id: 1n,
    isExpense: false,
    isService: true,
    servicePolicy: 'ordered_prepaid',
    state: 'sale',
    purchasePrice: 3,
    qtyDeliveredMethod: 'timesheet',
    standardPrice: 2,
    ...overrides,
  };
}

describe('purchase price constants', () => {
  test('the @api.depends list is the analytic amount and delivered method (:9)', () => {
    expect(PURCHASE_PRICE_COMPUTE_DEPENDS).toEqual([
      'analytic_line_ids.amount',
      'qty_delivered_method',
    ]);
  });

  test('the three excluded service policies and the timesheet delivery method (:16,:20)', () => {
    expect(NON_TIMESHEET_SERVICE_POLICIES).toEqual([
      'ordered_prepaid',
      'delivered_manual',
      'delivered_milestones',
    ]);
    expect(TIMESHEET_QTY_DELIVERED_METHOD).toBe('timesheet');
  });
});

describe('isServiceNonTimesheetLine (:14-18)', () => {
  test('accepts sold non-expense services with the three policies and a non-zero cost', () => {
    for (const servicePolicy of NON_TIMESHEET_SERVICE_POLICIES) {
      expect(isServiceNonTimesheetLine(makeLine({ servicePolicy }))).toBe(true);
    }
  });

  test('rejects expenses, non-services, other policies, other states and a zero cost', () => {
    expect(isServiceNonTimesheetLine(makeLine({ isExpense: true }))).toBe(false);
    expect(isServiceNonTimesheetLine(makeLine({ isService: false }))).toBe(false);
    expect(isServiceNonTimesheetLine(makeLine({ servicePolicy: 'delivered_timesheet' }))).toBe(
      false,
    );
    expect(isServiceNonTimesheetLine(makeLine({ servicePolicy: null }))).toBe(false);
    for (const state of ['draft', 'sent', 'cancel']) {
      expect(isServiceNonTimesheetLine(makeLine({ state }))).toBe(false);
    }
    expect(isServiceNonTimesheetLine(makeLine({ purchasePrice: 0 }))).toBe(false);
  });
});

describe('isTimesheetPurchasePriceLine (:19-21)', () => {
  test('timesheet delivery with a zero standard price qualifies', () => {
    expect(
      isTimesheetPurchasePriceLine(makeLine({ qtyDeliveredMethod: 'timesheet', standardPrice: 0 })),
    ).toBe(true);
  });

  test('a non-timesheet method or non-zero standard price does not', () => {
    expect(
      isTimesheetPurchasePriceLine(makeLine({ qtyDeliveredMethod: 'manual', standardPrice: 0 })),
    ).toBe(false);
    expect(
      isTimesheetPurchasePriceLine(makeLine({ qtyDeliveredMethod: 'timesheet', standardPrice: 2 })),
    ).toBe(false);
  });
});

describe('partitionPurchasePriceLines (:14-22)', () => {
  // Odoo case: test_no_recompute_purchase_price_not_timesheet
  // (tests/test_sale_timesheet_margin.py:92-199). The three products use
  // ordered_prepaid, delivered_manual and delivered_milestones with
  // standard_price 2 and purchase_price 3; adding timesheets keeps 3. The
  // simple service has standard_price 5 and is left to super, which sets 5.
  test('keeps the three non-timesheet service lines out of super and timesheet', () => {
    const ordered = makeLine({ id: 1n, servicePolicy: 'ordered_prepaid' });
    const manual = makeLine({ id: 2n, servicePolicy: 'delivered_manual' });
    const milestones = makeLine({ id: 3n, servicePolicy: 'delivered_milestones' });
    const simple = makeLine({
      id: 4n,
      servicePolicy: 'delivered_timesheet',
      standardPrice: 5,
      purchasePrice: 0,
    });
    const timesheet = makeLine({
      id: 5n,
      servicePolicy: 'delivered_timesheet',
      standardPrice: 0,
      purchasePrice: 0,
    });

    const partition = partitionPurchasePriceLines([ordered, manual, milestones, simple, timesheet]);

    expect(partition.serviceNonTimesheetLines.map((line) => line.id)).toEqual([1n, 2n, 3n]);
    expect(partition.timesheetLines.map((line) => line.id)).toEqual([5n]);
    expect(partition.superLines.map((line) => line.id)).toEqual([4n]);
  });

  // The two filters are computed from self independently (:14-21); the
  // recordset subtraction on :22 removes the union, so a line matching both
  // is still excluded from super.
  test('a line matching both filters is excluded from super by the subtraction', () => {
    const both = makeLine({
      id: 7n,
      servicePolicy: 'ordered_prepaid',
      standardPrice: 0,
      purchasePrice: 3,
    });
    const partition = partitionPurchasePriceLines([both]);

    expect(partition.timesheetLines).toEqual([both]);
    expect(partition.serviceNonTimesheetLines).toEqual([both]);
    expect(partition.superLines).toEqual([]);
  });
});

describe('computeTimesheetCostByLine (:28-31)', () => {
  // Odoo case: test_sale_timesheet_margin
  // (tests/test_sale_timesheet_margin.py:56-90): hourly cost 10 and a
  // timesheet of 2 units give amount -20, so -amount_sum / unit_amount_sum
  // is 10.
  test('negates the amount sum over the unit amount sum', () => {
    const costs = computeTimesheetCostByLine([{ lineId: 1n, amountSum: -20, unitAmountSum: 2 }]);
    expect(costs.get(1n)).toBe(10);
  });

  test('a zero unit amount sum yields 0.0 and signs follow the source formula', () => {
    const costs = computeTimesheetCostByLine([
      { lineId: 1n, amountSum: -20, unitAmountSum: 0 },
      { lineId: 2n, amountSum: 5, unitAmountSum: -2 },
    ]);
    expect(costs.get(1n)).toBe(0);
    expect(costs.get(2n)).toBe(2.5);
  });

  test('a later duplicate line key overwrites an earlier one like the dict comprehension', () => {
    const costs = computeTimesheetCostByLine([
      { lineId: 1n, amountSum: -20, unitAmountSum: 2 },
      { lineId: 1n, amountSum: -30, unitAmountSum: 2 },
    ]);
    expect(costs.get(1n)).toBe(15);
    expect(costs.size).toBe(1);
  });
});

describe('computeTimesheetPurchasePrice (:32-43)', () => {
  // Odoo case: test_sale_timesheet_margin
  // (tests/test_sale_timesheet_margin.py:56-90): uom_day._compute_quantity(
  // employee_manager.hourly_cost 10, project_time_mode hour) is 80.
  test('ports test_sale_timesheet_margin: day cost converts to the project time unit', () => {
    const costs = computeTimesheetCostByLine([{ lineId: 1n, amountSum: -20, unitAmountSum: 2 }]);
    const price = computeTimesheetPurchasePrice({
      lineId: 1n,
      costByLine: costs,
      standardPrice: 0,
      lineUom: day,
      productUom: day,
      projectTimeModeUom: hour,
      uomPrecisionDigits: digits,
      solCurrency: noConversion,
    });
    expect(price).toBe(80);
  });

  test('falls back to the product standard price when the line has no group (:34)', () => {
    const costs = computeTimesheetCostByLine([{ lineId: 2n, amountSum: -20, unitAmountSum: 2 }]);
    const price = computeTimesheetPurchasePrice({
      lineId: 1n,
      costByLine: costs,
      standardPrice: 12,
      lineUom: hour,
      productUom: hour,
      projectTimeModeUom: hour,
      uomPrecisionDigits: digits,
      solCurrency: noConversion,
    });
    expect(price).toBe(12);
  });

  test('a group cost of zero is kept instead of falling back to the standard price', () => {
    const price = computeTimesheetPurchasePrice({
      lineId: 1n,
      costByLine: new Map([[1n, 0]]),
      standardPrice: 12,
      lineUom: hour,
      productUom: hour,
      projectTimeModeUom: hour,
      uomPrecisionDigits: digits,
      solCurrency: noConversion,
    });
    expect(price).toBe(0);
  });

  test('uses the line UoM then the product UoM and skips conversion when equal (:35-40)', () => {
    const costs = new Map([[1n, 10]]);
    const base = {
      lineId: 1n,
      costByLine: costs,
      standardPrice: 0,
      projectTimeModeUom: hour,
      uomPrecisionDigits: digits,
      solCurrency: noConversion,
    };
    expect(computeTimesheetPurchasePrice({ ...base, lineUom: day, productUom: hour })).toBe(80);
    expect(computeTimesheetPurchasePrice({ ...base, lineUom: null, productUom: day })).toBe(80);
    expect(computeTimesheetPurchasePrice({ ...base, lineUom: hour, productUom: day })).toBe(10);
  });

  test('the UoM conversion rounds UP at the Product Unit precision (:37-40)', () => {
    const small: UnitOfMeasure = { id: 3n, factor: 1 };
    const large: UnitOfMeasure = { id: 4n, factor: 8 };
    const price = computeTimesheetPurchasePrice({
      lineId: 1n,
      costByLine: new Map([[1n, 1]]),
      standardPrice: 0,
      lineUom: small,
      productUom: small,
      projectTimeModeUom: large,
      uomPrecisionDigits: digits,
      solCurrency: noConversion,
    });
    expect(price).toBe(0.13);
  });

  test('converts the UoM-adjusted cost through _convert_to_sol_currency (:42-43)', () => {
    const price = computeTimesheetPurchasePrice({
      lineId: 1n,
      costByLine: new Map([[1n, 80]]),
      standardPrice: 0,
      lineUom: hour,
      productUom: hour,
      projectTimeModeUom: hour,
      uomPrecisionDigits: digits,
      solCurrency: {
        fromCurrencyId: 2n,
        lineCurrencyId: 1n,
        orderCurrencyId: 1n,
        rateRows: [
          { currency: 1n, company: null, day: '2026-01-01', rate: 1 },
          { currency: 2n, company: null, day: '2026-01-01', rate: 2 },
        ],
        rootCompanyId: 1n,
        orderDate: '2026-01-02',
      },
    });
    expect(price).toBe(40);
  });
});
