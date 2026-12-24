import { describe, expect, test } from 'bun:test';

import {
  appendPickingBillableTypes,
  BASE_REVENUE_BILLABLE_TYPES,
  computeCategoryReport,
  PICKING_BILLABLE_TYPES,
  PICKING_COST_BILLABLE_TYPE,
  PICKING_REVENUE_BILLABLE_TYPE,
  selectBillableCost,
  selectInvoiceType,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_project_stock/models/
//   account_analytic_line.py:9-29
// Odoo case: tests/test_analytic_line.py:38-70 (test_analytic_line_billable_type).

const superTypes = [
  [10, '01_revenues_fixed', 'Service Revenue (Fixed Price)'],
  [180, '12_vendor_bill', 'Vendor Bills'],
] as const;

describe('appendPickingBillableTypes (_get_billable_types, :9-13)', () => {
  test('appends the revenue and cost entries with sequences 80 and 190', () => {
    expect(appendPickingBillableTypes(superTypes).slice(-2)).toEqual([
      [80, PICKING_REVENUE_BILLABLE_TYPE, 'Inventory Transfers (Revenue)'],
      [190, PICKING_COST_BILLABLE_TYPE, 'Inventory Transfers (Costs)'],
    ]);
    expect(appendPickingBillableTypes(superTypes)).toHaveLength(4);
    expect(PICKING_BILLABLE_TYPES).toEqual(appendPickingBillableTypes([]));
  });

  test('accepts translated labels and leaves super untouched', () => {
    const result = appendPickingBillableTypes(superTypes, {
      revenue: 'Transferts (Revenu)',
      cost: 'Transferts (Couts)',
    });
    expect(result[2]).toEqual([80, PICKING_REVENUE_BILLABLE_TYPE, 'Transferts (Revenu)']);
    expect(result[3]).toEqual([190, PICKING_COST_BILLABLE_TYPE, 'Transferts (Couts)']);
    expect(result.slice(0, 2)).toEqual([...superTypes]);
    expect(superTypes).toHaveLength(2);
  });
});

describe('computeCategoryReport (_compute_category_report, :15-19)', () => {
  test('picking revenues report revenues and picking costs report costs', () => {
    expect(computeCategoryReport(PICKING_REVENUE_BILLABLE_TYPE)).toBe('revenues');
    expect(computeCategoryReport(PICKING_COST_BILLABLE_TYPE)).toBe('costs');
  });

  test('other types follow the base revenue list', () => {
    expect(computeCategoryReport('19_materials')).toBe('revenues');
    expect(computeCategoryReport('12_vendor_bill')).toBe('costs');
    expect(computeCategoryReport(false)).toBe('costs');
    expect(computeCategoryReport(null)).toBe('costs');
    expect(BASE_REVENUE_BILLABLE_TYPES).toContain('19_materials');
  });

  test('a caller can narrow the base list for the sale_timesheet override', () => {
    expect(computeCategoryReport('19_materials', [])).toBe('costs');
    expect(computeCategoryReport(PICKING_REVENUE_BILLABLE_TYPE, [])).toBe('revenues');
  });
});

describe('selectBillableCost (_set_billable_cost, :21-24)', () => {
  test('picking entries get the negative inventory-transfer type', () => {
    expect(selectBillableCost('picking_entry')).toBe(PICKING_COST_BILLABLE_TYPE);
  });

  test('other categories keep the sale_project cost selection', () => {
    expect(selectBillableCost('vendor_bill')).toBe('12_vendor_bill');
    expect(selectBillableCost('other')).toBe('30_other_costs');
    expect(selectBillableCost(false)).toBe('30_other_costs');
  });
});

describe('selectInvoiceType (_get_invoice_type, :26-29)', () => {
  test('picking entries override the invoice type with the picking revenue type', () => {
    expect(selectInvoiceType('picking_entry', '19_materials')).toBe(PICKING_REVENUE_BILLABLE_TYPE);
  });

  test('other categories keep super invoice type', () => {
    expect(selectInvoiceType('vendor_bill', '19_materials')).toBe('19_materials');
  });
});

describe('Odoo test_analytic_line_billable_type (tests/test_analytic_line.py:38-70)', () => {
  test('outgoing and incoming picking analytic lines get their billable_type and report', () => {
    // sale_project._compute_project_billable_type:89-96 dispatches on the sign of
    // amount and unit_amount; the AAL category comes from project_stock_account.
    const computeLine = (amount: number, unitAmount: number) =>
      amount >= 0 && unitAmount >= 0
        ? selectInvoiceType('picking_entry', '19_materials')
        : selectBillableCost('picking_entry');

    const outgoingType = computeLine(-300, 3);
    const incomingType = computeLine(1000, 5);

    expect(outgoingType).toBe('16_picking_entry_negative');
    expect(computeCategoryReport(outgoingType)).toBe('costs');
    expect(incomingType).toBe('15_picking_entry_positive');
    expect(computeCategoryReport(incomingType)).toBe('revenues');
  });
});
