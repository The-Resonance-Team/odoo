import { describe, expect, test } from 'bun:test';

import {
  computeCategoryReport,
  computeProjectBillableType,
  getBillableProduct,
  getBillableTypeValues,
  getInvoiceType,
  getSoMappingDomain,
  getSoMappingFromProject,
  keepsProjectDistribution,
  shouldReceiveProjectDistribution,
} from '../index';

// Odoo 20 source: sale_project/models/account_analytic_line.py:5-90 and
// account_move_line.py:27-78. Odoo cases: test_analytic_distribution.py::
// test_get_so_mapping_domain_with_no_analytic_distribution asserts Domain.FALSE
// for a line without a distribution; test_reinvoice.py exercises the billable
// types through the re-invoiced sale lines.

describe('billable types (account_analytic_line.py:5-43)', () => {
  test('the selection is ordered by declaration sequence', () => {
    expect(getBillableTypeValues()).toEqual([
      '01_revenues_fixed',
      '10_service_revenues',
      '05_revenues_milestones',
      '07_revenues_manual',
      '19_materials',
      '11_other_revenues',
      '12_vendor_bill',
      '30_other_costs',
    ]);
  });

  const base = {
    amount: 10,
    unitAmount: 1,
    productType: 'service',
    invoicePolicy: 'order',
    serviceType: 'manual',
    category: 'other',
  };

  test('materials and other revenue products', () => {
    expect(computeProjectBillableType({ ...base, productType: 'consu' })).toEqual({
      billableType: '19_materials',
      isRevenue: true,
    });
    expect(computeProjectBillableType({ ...base, productType: 'product' })).toEqual({
      billableType: '11_other_revenues',
      isRevenue: true,
    });
  });

  test('service products split by invoice policy and service type', () => {
    expect(computeProjectBillableType({ ...base, invoicePolicy: 'order' }).billableType).toBe(
      '01_revenues_fixed',
    );
    const delivery = { ...base, invoicePolicy: 'delivery' };
    expect(computeProjectBillableType({ ...delivery, serviceType: 'timesheet' }).billableType).toBe(
      '10_service_revenues',
    );
    expect(
      computeProjectBillableType({ ...delivery, serviceType: 'milestones' }).billableType,
    ).toBe('05_revenues_milestones');
    expect(computeProjectBillableType({ ...delivery, serviceType: 'manual' }).billableType).toBe(
      '07_revenues_manual',
    );
    expect(computeProjectBillableType({ ...delivery, serviceType: 'other' }).billableType).toBe(
      '01_revenues_fixed',
    );
    expect(computeProjectBillableType({ ...base, invoicePolicy: 'other' }).billableType).toBe(
      '11_other_revenues',
    );
  });

  test('a negative amount or unit amount is a cost', () => {
    expect(computeProjectBillableType({ ...base, amount: -1 })).toEqual({
      billableType: '30_other_costs',
      isRevenue: false,
    });
    expect(computeProjectBillableType({ ...base, unitAmount: -1 }).billableType).toBe(
      '30_other_costs',
    );
    expect(
      computeProjectBillableType({ ...base, amount: -1, category: 'vendor_bill' }).billableType,
    ).toBe('12_vendor_bill');
  });

  test('the category report splits revenue types from costs', () => {
    expect(computeCategoryReport('01_revenues_fixed')).toBe('revenues');
    expect(computeCategoryReport('19_materials')).toBe('revenues');
    expect(computeCategoryReport('12_vendor_bill')).toBe('costs');
    expect(computeCategoryReport('30_other_costs')).toBe('costs');
  });

  test('the billable product is the line product, then the sale line product', () => {
    expect(getBillableProduct(5n, 6n)).toBe(5n);
    expect(getBillableProduct(null, 6n)).toBe(6n);
    expect(getBillableProduct(null, null)).toBeNull();
    expect(getInvoiceType('19_materials')).toBe('19_materials');
  });
});

describe('sale order mapping domain (account_move_line.py:27-35)', () => {
  const accounts = [
    { id: 1n, columnName: 'plan_a' },
    { id: 2n, columnName: 'plan_b' },
  ];

  test('no distribution is the false domain (Odoo test)', () => {
    expect(getSoMappingDomain([{ analyticDistribution: null }], accounts)).toEqual({
      kind: 'false',
    });
    expect(getSoMappingDomain([], accounts)).toEqual({ kind: 'false' });
  });

  test('each key is an AND group and the keys are ORed', () => {
    expect(
      getSoMappingDomain(
        [{ analyticDistribution: { '1,2': 100 } }, { analyticDistribution: { '2': 50 } }],
        accounts,
      ),
    ).toEqual({
      kind: 'or',
      terms: [
        [
          { field: 'plan_a', operator: '=', value: 1n },
          { field: 'plan_b', operator: '=', value: 2n },
        ],
        [{ field: 'plan_b', operator: '=', value: 2n }],
      ],
    });
  });

  test('an unknown account contributes no leaf', () => {
    expect(getSoMappingDomain([{ analyticDistribution: { '1,99': 100 } }], accounts)).toEqual({
      kind: 'or',
      terms: [[{ field: 'plan_a', operator: '=', value: 1n }]],
    });
  });
});

describe('sale order mapping from project (account_move_line.py:37-78)', () => {
  const projects: { id: bigint; analyticDistribution: Record<string, number> | null }[] = [
    { id: 10n, analyticDistribution: { '1': 100 } },
    { id: 20n, analyticDistribution: { '1,2': 100 } },
    { id: 21n, analyticDistribution: null },
  ];
  const orderIdsByProject = new Map<bigint, readonly bigint[]>([
    [10n, [100n]],
    [20n, [101n, 102n]],
  ]);
  const saleOrders = [
    { id: 100n, state: 'sale', createDate: '2024-02-01' },
    { id: 101n, state: 'draft', createDate: '2024-03-01' },
    { id: 102n, state: 'sale', createDate: '2024-01-01' },
  ];

  test('a line maps to the order of the project sharing its key', () => {
    const mapping = getSoMappingFromProject({
      moveLines: [{ id: 1n, analyticDistribution: { '1': 100 } }],
      projects,
      orderIdsByProject,
      saleOrders,
    });
    expect(mapping.get(1n)).toBe(100n);
  });

  test('the most recent order is chosen, with a confirmed order preferred', () => {
    const mapping = getSoMappingFromProject({
      moveLines: [{ id: 2n, analyticDistribution: { '1,2': 100 } }],
      projects,
      orderIdsByProject,
      saleOrders,
    });
    // Orders sorted by date desc: 101 (draft, 03-01), 102 (sale, 01-01).
    // The sale-state filter keeps 102, which wins over the most recent 101.
    expect(mapping.get(2n)).toBe(102n);
  });

  test('without a confirmed order the most recent one wins', () => {
    const mapping = getSoMappingFromProject({
      moveLines: [{ id: 2n, analyticDistribution: { '1,2': 100 } }],
      projects,
      orderIdsByProject,
      saleOrders: [
        { id: 101n, state: 'draft', createDate: '2024-03-01' },
        { id: 102n, state: 'draft', createDate: '2024-01-01' },
      ],
    });
    expect(mapping.get(2n)).toBe(101n);
  });

  test('several matching projects union their orders', () => {
    const mapping = getSoMappingFromProject({
      moveLines: [{ id: 5n, analyticDistribution: { '1': 50, '1,2': 50 } }],
      projects,
      orderIdsByProject,
      saleOrders,
    });
    expect(mapping.get(5n)).toBe(100n);
  });

  test('lines without a matching project or order are absent', () => {
    const mapping = getSoMappingFromProject({
      moveLines: [
        { id: 3n, analyticDistribution: { '2': 100 } },
        { id: 4n, analyticDistribution: null },
        { id: 6n, analyticDistribution: { '1': 100 } },
      ],
      projects,
      orderIdsByProject: new Map([[10n, []]]),
      saleOrders,
    });
    expect(mapping.size).toBe(0);
  });
});

describe('journal item distribution filter (account_move_line.py:12-25)', () => {
  // Odoo cases: test_analytic_distribution.py
  //   test_payment_line_does_not_receive_project_analytic_distribution
  //   test_tax_line_does_not_receive_project_analytic_distribution
  const target = {
    accountType: 'expense',
    hasPayment: false,
    hasOriginPayment: false,
    hasTaxRepartitionLine: false,
  };

  test('a regular journal item receives the project distribution', () => {
    expect(shouldReceiveProjectDistribution(target)).toBe(true);
    expect(shouldReceiveProjectDistribution({ ...target, accountType: 'income' })).toBe(true);
  });

  test('receivable and payable lines, payments and tax lines are excluded', () => {
    expect(shouldReceiveProjectDistribution({ ...target, accountType: 'asset_receivable' })).toBe(
      false,
    );
    expect(shouldReceiveProjectDistribution({ ...target, accountType: 'liability_payable' })).toBe(
      false,
    );
    expect(shouldReceiveProjectDistribution({ ...target, hasPayment: true })).toBe(false);
    expect(shouldReceiveProjectDistribution({ ...target, hasOriginPayment: true })).toBe(false);
    expect(shouldReceiveProjectDistribution({ ...target, hasTaxRepartitionLine: true })).toBe(
      false,
    );
  });

  test('an existing sale-line project distribution is kept from the standard compute', () => {
    expect(keepsProjectDistribution({ '1': 100 }, true)).toBe(true);
    expect(keepsProjectDistribution(null, true)).toBe(false);
    expect(keepsProjectDistribution({ '1': 100 }, false)).toBe(false);
  });
});
