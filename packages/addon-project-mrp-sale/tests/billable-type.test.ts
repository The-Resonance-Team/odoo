import { describe, expect, test } from 'bun:test';

import {
  MANUFACTURING_ORDER_ANALYTIC_CATEGORY,
  MANUFACTURING_ORDER_BILLABLE_TYPE,
  MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY,
  extendBillableTypesWithManufacturingOrder,
  manufacturingOrderBillableTypeForCategory,
  partitionManufacturingOrderCostLines,
  type BillableTypeEntry,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_sale/models/account_analytic_line.py
// (pinned 67611077d3ee).
// Odoo case: test_sale_mrp_account.py test_analytic_line_billable_type_mrp —
// when a project is set on a manufacturing order, the raw-move analytic lines
// get category_report='costs' and billable_type='14_manufacturing_order'.

describe('manufacturing order billable type constants (:8-9)', () => {
  test('the bridge appends the manufacturing-order entry', () => {
    expect(MANUFACTURING_ORDER_ANALYTIC_CATEGORY).toBe('manufacturing_order');
    expect(MANUFACTURING_ORDER_BILLABLE_TYPE).toBe('14_manufacturing_order');
    expect(MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY).toEqual({
      sequence: 160,
      key: '14_manufacturing_order',
      label: 'Manufacturing Orders',
    });
  });
});

describe('extendBillableTypesWithManufacturingOrder (_get_billable_types, :8-9)', () => {
  const base: BillableTypeEntry[] = [
    { sequence: 10, key: '01_revenues_fixed', label: 'Service Revenue (Fixed Price)' },
    { sequence: 180, key: '12_vendor_bill', label: 'Vendor Bills' },
    { sequence: 200, key: '30_other_costs', label: 'Other Costs' },
  ];

  test('appends the manufacturing-order entry after the super types', () => {
    // :9: return super()._get_billable_types() + [(160, '14_manufacturing_order', ...)]
    expect(extendBillableTypesWithManufacturingOrder(base)).toEqual([
      ...base,
      { sequence: 160, key: '14_manufacturing_order', label: 'Manufacturing Orders' },
    ]);
  });

  test('returns a new array and does not mutate the input', () => {
    const original = [...base];
    const result = extendBillableTypesWithManufacturingOrder(base);
    expect(result).not.toBe(base);
    expect(base).toEqual(original);
  });

  test('appends to an empty super list', () => {
    expect(extendBillableTypesWithManufacturingOrder([])).toEqual([
      MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY,
    ]);
  });
});

describe('manufacturingOrderBillableTypeForCategory (_set_billable_cost, :11-14)', () => {
  test('a manufacturing_order cost line is classified as a manufacturing order', () => {
    // test_analytic_line_billable_type_mrp: the raw-move aal gets
    // billable_type='14_manufacturing_order' (and category_report='costs',
    // which sale_project derives from a non-revenue billable type).
    expect(manufacturingOrderBillableTypeForCategory('manufacturing_order')).toBe(
      '14_manufacturing_order',
    );
  });

  test('other categories are left to the super cost classification', () => {
    // :14: super(AccountAnalyticLine, self - aals_mrp)._set_billable_cost()
    expect(manufacturingOrderBillableTypeForCategory('vendor_bill')).toBeNull();
    expect(manufacturingOrderBillableTypeForCategory('other')).toBeNull();
    expect(manufacturingOrderBillableTypeForCategory('')).toBeNull();
  });
});

describe('partitionManufacturingOrderCostLines (_set_billable_cost, :11-14)', () => {
  test('splits manufacturing-order lines from the rest, preserving order', () => {
    // :12-14: filter aals_mrp (category == 'manufacturing_order'), set their
    // billable_type, then delegate super for the remainder.
    const lines = [
      { id: 1n, category: 'vendor_bill' },
      { id: 2n, category: 'manufacturing_order' },
      { id: 3n, category: 'other' },
      { id: 4n, category: 'manufacturing_order' },
    ];
    expect(partitionManufacturingOrderCostLines(lines)).toEqual({
      manufacturingOrderLines: [
        { id: 2n, category: 'manufacturing_order' },
        { id: 4n, category: 'manufacturing_order' },
      ],
      otherLines: [
        { id: 1n, category: 'vendor_bill' },
        { id: 3n, category: 'other' },
      ],
    });
  });

  test('all manufacturing-order lines go to the bridge bucket', () => {
    const lines = [{ category: 'manufacturing_order' }, { category: 'manufacturing_order' }];
    const result = partitionManufacturingOrderCostLines(lines);
    expect(result.manufacturingOrderLines).toEqual(lines);
    expect(result.otherLines).toEqual([]);
  });

  test('no manufacturing-order lines leaves everything to super', () => {
    const lines = [{ category: 'vendor_bill' }, { category: 'other' }];
    const result = partitionManufacturingOrderCostLines(lines);
    expect(result.manufacturingOrderLines).toEqual([]);
    expect(result.otherLines).toEqual(lines);
  });

  test('empty input produces empty groups', () => {
    expect(partitionManufacturingOrderCostLines([])).toEqual({
      manufacturingOrderLines: [],
      otherLines: [],
    });
  });
});
