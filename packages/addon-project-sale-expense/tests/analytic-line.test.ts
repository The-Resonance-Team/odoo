import { describe, expect, test } from 'bun:test';

import {
  BASE_REVENUE_BILLABLE_TYPES,
  EXPENSE_BILLABLE_TYPES,
  EXPENSE_CATEGORY_SELECTION,
  REVENUE_BILLABLE_TYPES_WITH_EXPENSES,
  computeExpenseCategoryReport,
  extendExpenseBillableTypes,
  getExpenseInvoiceType,
  selectExpenseBillableTypes,
  setExpenseBillableCost,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_sale_expense/models/account_analytic_line.py.
// Odoo cases: tests/test_project_sale_expense.py
//   test_analytic_line_billable_type_expense_revenue (:61-75),
//   test_analytic_line_billable_type_reinvoiced_expense (:77-96),
//   test_company_paid_expense_from_project_no_phantom_revenue (:21-40),
//   test_aal_category_expense (:157-190).

const baseTypes = [
  { sequence: 10, value: '01_revenues_fixed', label: 'Service Revenue (Fixed Price)' },
  { sequence: 20, value: '10_service_revenues', label: 'Service Revenue (Time & Materials)' },
  { sequence: 30, value: '05_revenues_milestones', label: 'Service Revenue (Milestones)' },
  { sequence: 40, value: '07_revenues_manual', label: 'Service Revenue (Manual)' },
  { sequence: 70, value: '19_materials', label: 'Materials' },
  { sequence: 90, value: '11_other_revenues', label: 'Other Revenue' },
  { sequence: 180, value: '12_vendor_bill', label: 'Vendor Bills' },
  { sequence: 200, value: '30_other_costs', label: 'Other Costs' },
];

describe('category and billable type selections (account_analytic_line.py:8,11-16)', () => {
  test('category selection_add adds expense', () => {
    expect(EXPENSE_CATEGORY_SELECTION).toEqual([['expense', 'Expense']]);
  });

  test('_get_billable_types appends the two expense entries after super()', () => {
    expect(extendExpenseBillableTypes(baseTypes)).toEqual([
      ...baseTypes,
      ...EXPENSE_BILLABLE_TYPES,
    ]);
    expect(EXPENSE_BILLABLE_TYPES).toEqual([
      { sequence: 60, value: '18_expense_revenues', label: 'Expenses (Revenue)' },
      { sequence: 170, value: '13_expense', label: 'Expenses (Costs)' },
    ]);
  });

  test('_selection_billable_type orders by sequence, not value prefix', () => {
    expect(selectExpenseBillableTypes(baseTypes).map(([value]) => value)).toEqual([
      '01_revenues_fixed',
      '10_service_revenues',
      '05_revenues_milestones',
      '07_revenues_manual',
      '18_expense_revenues',
      '19_materials',
      '11_other_revenues',
      '13_expense',
      '12_vendor_bill',
      '30_other_costs',
    ]);
  });
});

describe('_get_invoice_type (account_analytic_line.py:32-35)', () => {
  test('an expense category line is an expense revenue', () => {
    // test_analytic_line_billable_type_expense_revenue: positive expense line.
    expect(
      getExpenseInvoiceType({ category: 'expense', soLineIsExpense: false }, '10_service_revenues'),
    ).toBe('18_expense_revenues');
  });

  test('a line reinvoiced from an expense so_line is an expense revenue', () => {
    // test_analytic_line_billable_type_reinvoiced_expense.
    expect(
      getExpenseInvoiceType({ category: 'invoice', soLineIsExpense: true }, '10_service_revenues'),
    ).toBe('18_expense_revenues');
  });

  test('other lines keep the base invoice type', () => {
    expect(
      getExpenseInvoiceType({ category: 'invoice', soLineIsExpense: false }, '10_service_revenues'),
    ).toBe('10_service_revenues');
    expect(getExpenseInvoiceType({ category: null, soLineIsExpense: false }, null)).toBeNull();
  });
});

describe('_set_billable_cost (account_analytic_line.py:23-27)', () => {
  test('an expense category cost line takes 13_expense', () => {
    // test_aal_category_expense and test_company_paid_expense_from_project_no_phantom_revenue.
    expect(setExpenseBillableCost('expense')).toBe('13_expense');
    expect(computeExpenseCategoryReport('13_expense')).toBe('costs');
  });

  test('other categories keep the base cost type', () => {
    expect(setExpenseBillableCost('vendor_bill')).toBe('12_vendor_bill');
    expect(setExpenseBillableCost('invoice')).toBe('30_other_costs');
    expect(setExpenseBillableCost(null, '30_other_costs')).toBe('30_other_costs');
  });
});

describe('_compute_category_report (account_analytic_line.py:18-21)', () => {
  test('expense revenues are revenues', () => {
    // test_analytic_line_billable_type_expense_revenue and
    // test_analytic_line_billable_type_reinvoiced_expense.
    expect(REVENUE_BILLABLE_TYPES_WITH_EXPENSES).toContain('18_expense_revenues');
    expect(computeExpenseCategoryReport('18_expense_revenues')).toBe('revenues');
  });

  test('base revenue types stay revenues', () => {
    for (const billableType of BASE_REVENUE_BILLABLE_TYPES) {
      expect(computeExpenseCategoryReport(billableType)).toBe('revenues');
    }
  });

  test('cost types are costs', () => {
    expect(computeExpenseCategoryReport('13_expense')).toBe('costs');
    expect(computeExpenseCategoryReport('12_vendor_bill')).toBe('costs');
    expect(computeExpenseCategoryReport('09_non_billable')).toBe('costs');
    expect(computeExpenseCategoryReport(null)).toBe('costs');
  });
});
