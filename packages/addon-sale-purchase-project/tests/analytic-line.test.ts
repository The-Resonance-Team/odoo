import { describe, expect, test } from 'bun:test';

import {
  PURCHASE_ORDER_BILLABLE_TYPE,
  REVENUE_BILLABLE_TYPES,
  appendPurchaseOrderBillableType,
  computeCategoryReport,
  computeProjectBillableType,
  matchesPurchaseOrderBillableLine,
  resolveBillableCost,
  selectionBillableType,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_purchase_project/models/account_analytic_line.py.
//   _get_billable_types :7-8, _compute_project_billable_type :10-12,
//   _set_billable_cost :14-17
// Base selection and cost/report computes come from
// odoo-old/addons/sale_project/models/account_analytic_line.py.
// Odoo test: tests/test_sale_purchase_project.py
//   test_analytic_line_billable_type_purchase_order :48-67

const baseTypes = [
  { sequence: 10, value: '01_revenues_fixed', label: 'Service Revenue (Fixed Price)' },
  { sequence: 90, value: '11_other_revenues', label: 'Other Revenue' },
  { sequence: 140, value: '09_non_billable', label: 'Timesheets (Non-Billable)' },
  { sequence: 180, value: '12_vendor_bill', label: 'Vendor Bills' },
  { sequence: 200, value: '30_other_costs', label: 'Other Costs' },
];

describe('appendPurchaseOrderBillableType (_get_billable_types, :7-8)', () => {
  test('appends (150, 20_purchase_order, Purchase Orders) to super()', () => {
    expect(appendPurchaseOrderBillableType(baseTypes)).toEqual([
      ...baseTypes,
      { sequence: 150, value: '20_purchase_order', label: 'Purchase Orders' },
    ]);
  });

  test('does not mutate the base list or share the appended entry', () => {
    const base = [...baseTypes];
    const extended = appendPurchaseOrderBillableType(base);
    extended[extended.length - 1] = { sequence: 1, value: 'x', label: 'y' };
    expect(base).toEqual(baseTypes);
  });

  test('the selection sorts the appended type by sequence, between 140 and 180', () => {
    const selection = selectionBillableType(appendPurchaseOrderBillableType(baseTypes));
    expect(selection[3]).toEqual(['20_purchase_order', 'Purchase Orders']);
    expect(selection.map(([value]) => value)).toEqual([
      '01_revenues_fixed',
      '11_other_revenues',
      '09_non_billable',
      '20_purchase_order',
      '12_vendor_bill',
      '30_other_costs',
    ]);
  });

  test('selection sorts by value and label when sequences tie, as Python tuples do', () => {
    expect(
      selectionBillableType([
        { sequence: 10, value: 'b', label: 'a' },
        { sequence: 10, value: 'a', label: 'b' },
        { sequence: 10, value: 'a', label: 'a' },
      ]),
    ).toEqual([
      ['a', 'a'],
      ['a', 'b'],
      ['b', 'a'],
    ]);
  });

  test('the exported constant and selection label match the English source', () => {
    expect(PURCHASE_ORDER_BILLABLE_TYPE).toEqual({
      sequence: 150,
      value: '20_purchase_order',
      label: 'Purchase Orders',
    });
  });
});

describe('matchesPurchaseOrderBillableLine and resolveBillableCost (_set_billable_cost, :14-17)', () => {
  test('a vendor bill line linked to a purchase line matches (:15)', () => {
    expect(
      matchesPurchaseOrderBillableLine({ category: 'vendor_bill', hasPurchaseLine: true }),
    ).toBe(true);
  });

  test('a plain vendor bill without a purchase line does not match', () => {
    expect(
      matchesPurchaseOrderBillableLine({ category: 'vendor_bill', hasPurchaseLine: false }),
    ).toBe(false);
  });

  test('a non-vendor-bill line with a purchase line does not match', () => {
    expect(matchesPurchaseOrderBillableLine({ category: 'other', hasPurchaseLine: true })).toBe(
      false,
    );
  });

  test('resolves to 20_purchase_order for a PO vendor bill (:16)', () => {
    expect(
      resolveBillableCost({ category: 'vendor_bill', hasPurchaseLine: true }, '12_vendor_bill'),
    ).toBe('20_purchase_order');
  });

  test('keeps super() result for a plain vendor bill (self - aals_purchase, :17)', () => {
    expect(
      resolveBillableCost({ category: 'vendor_bill', hasPurchaseLine: false }, '12_vendor_bill'),
    ).toBe('12_vendor_bill');
  });

  test('keeps super() result for a non-vendor-bill line', () => {
    expect(
      resolveBillableCost({ category: 'other', hasPurchaseLine: false }, '30_other_costs'),
    ).toBe('30_other_costs');
  });
});

describe('computeProjectBillableType (_compute_project_billable_type, :10-12)', () => {
  test('a PO vendor bill with a negative amount gets 20_purchase_order (Odoo test:66)', () => {
    const type = computeProjectBillableType(
      { category: 'vendor_bill', hasPurchaseLine: true, amount: -100, unitAmount: 1 },
      () => '01_revenues_fixed',
    );
    expect(type).toBe('20_purchase_order');
    expect(computeCategoryReport(type)).toBe('costs');
    expect(REVENUE_BILLABLE_TYPES).not.toContain(type);
  });

  test('a plain vendor bill with a negative amount keeps 12_vendor_bill', () => {
    expect(
      computeProjectBillableType(
        { category: 'vendor_bill', hasPurchaseLine: false, amount: -100, unitAmount: 1 },
        () => '01_revenues_fixed',
      ),
    ).toBe('12_vendor_bill');
  });

  test('a negative non-vendor-bill cost keeps 30_other_costs', () => {
    expect(
      computeProjectBillableType(
        { category: 'other', hasPurchaseLine: false, amount: -100, unitAmount: -1 },
        () => '01_revenues_fixed',
      ),
    ).toBe('30_other_costs');
  });

  test('a non-negative line takes the inherited revenue type, unchanged by this bridge', () => {
    expect(
      computeProjectBillableType(
        { category: 'vendor_bill', hasPurchaseLine: true, amount: 100, unitAmount: 1 },
        () => '10_service_revenues',
      ),
    ).toBe('10_service_revenues');
  });

  test('zero amount and zero unit_amount still take the revenue branch', () => {
    expect(
      computeProjectBillableType(
        { category: 'vendor_bill', hasPurchaseLine: true, amount: 0, unitAmount: 0 },
        () => '01_revenues_fixed',
      ),
    ).toBe('01_revenues_fixed');
  });

  test('category_report is costs for the PO type and revenues for revenue types', () => {
    expect(computeCategoryReport('20_purchase_order')).toBe('costs');
    expect(computeCategoryReport('12_vendor_bill')).toBe('costs');
    for (const type of REVENUE_BILLABLE_TYPES) {
      expect(computeCategoryReport(type)).toBe('revenues');
    }
  });
});
