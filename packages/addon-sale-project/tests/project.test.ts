import { describe, expect, it, test } from 'bun:test';

import {
  checkAllowBillableProjects,
  computeDisplaySalesStatButtons,
  computeInvoiceCount,
  computeProjectPartnerId,
  computeProjectSaleLineId,
  computeRealCost,
  computeSaleOrderCounts,
  getHidePartner,
  getProjectDefaultGetValues,
  getProjectsForInvoiceStatus,
  getTemplateDefaultContextWhitelist,
  getTemplateToProjectConfirmationCallbacks,
  hasTemplateUnlinkWarning,
  mapTasksDefaultValues,
  onchangePartnerId,
  onchangeReinvoicedSaleOrderId,
  onchangeSaleLineId,
} from '../index';

// Odoo 20 source: sale_project/models/project_project.py. Odoo cases:
// test_project_project.py::test_projects_to_make_billable (partner tasks),
// test_sale_project.py::test_sale_order_amount_total_multi_currency (converted
// totals), test_onchange_sale_fields (the reinvoiced order/sale line onchanges),
// test_create_project_on_fly (default_get values), test_analytic_distribution.py
// (invoice counts use the project account) and test_sale_warning.py.

describe('project defaults and requires (project_project.py:54-84)', () => {
  test('an order in draft, sent or sale prefills the reinvoiced order', () => {
    expect(getProjectDefaultGetValues('sale', 1n, 5n)).toEqual({
      reinvoicedSaleOrderId: 1n,
      saleLineId: 5n,
    });
    expect(getProjectDefaultGetValues('draft', 1n, null)).toEqual({
      reinvoicedSaleOrderId: 1n,
      saleLineId: null,
    });
    expect(getProjectDefaultGetValues('cancel', 1n, 5n)).toBeNull();
    expect(getProjectDefaultGetValues('sale', null, 5n)).toBeNull();
  });

  test('generated tasks start without a sale line', () => {
    expect(mapTasksDefaultValues({ name: 'Task', saleLineId: 5 })).toEqual({
      name: 'Task',
      saleLineId: false,
    });
  });

  test('a partner makes a project billable', () => {
    expect(onchangePartnerId(false, 3n)).toBe(true);
    expect(onchangePartnerId(false, null)).toBe(false);
    expect(onchangePartnerId(true, null)).toBe(true);
  });
});

describe('partner and sale line computes (project_project.py:79-93)', () => {
  const base = { allowBillable: true, companyId: 2n, partnerCompanyId: 2n, partnerId: 3n };

  test('a non-billable project drops its partner', () => {
    expect(computeProjectPartnerId({ ...base, allowBillable: false })).toBeNull();
  });

  test('a partner of another company is dropped', () => {
    expect(computeProjectPartnerId({ ...base, partnerCompanyId: 4n })).toBeNull();
    expect(computeProjectPartnerId({ ...base, companyId: null })).toBe(3n);
    expect(computeProjectPartnerId({ ...base, partnerCompanyId: null })).toBe(3n);
    expect(computeProjectPartnerId(base)).toBe(3n);
  });

  test('a sale line is kept only when the partner commercial entity matches', () => {
    expect(computeProjectSaleLineId(5n, 3n, 3n)).toBe(5n);
    expect(computeProjectSaleLineId(5n, 3n, 4n)).toBeNull();
    expect(computeProjectSaleLineId(5n, null, 4n)).toBeNull();
    expect(computeProjectSaleLineId(null, 3n, 4n)).toBeNull();
  });

  test('the sales stat buttons need both a billable project and a partner', () => {
    expect(computeDisplaySalesStatButtons(true, 3n)).toBe(true);
    expect(computeDisplaySalesStatButtons(true, null)).toBe(false);
    expect(computeDisplaySalesStatButtons(false, 3n)).toBe(false);
  });
});

describe('invoice status links (project_project.py:111-143)', () => {
  const links = [
    {
      projectId: 1n,
      saleOrderId: 100n,
      invoiceStatus: 'to invoice',
      via: 'task' as const,
      activeTask: true,
    },
    {
      projectId: 1n,
      saleOrderId: 101n,
      invoiceStatus: 'no',
      via: 'sale-line' as const,
      activeTask: false,
    },
    {
      projectId: 2n,
      saleOrderId: 102n,
      invoiceStatus: 'to invoice',
      via: 'task' as const,
      activeTask: false,
    },
    {
      projectId: 3n,
      saleOrderId: 103n,
      invoiceStatus: 'no',
      via: 'sale-line' as const,
      activeTask: false,
    },
  ];

  test('an active task or a sale line matches the invoice status', () => {
    expect(getProjectsForInvoiceStatus([1n, 2n, 3n], links, 'to invoice')).toEqual(new Set([1n]));
    expect(getProjectsForInvoiceStatus([1n, 2n, 3n], links, 'no')).toEqual(new Set([1n, 3n]));
    expect(getProjectsForInvoiceStatus([1n, 2n], links, 'no')).toEqual(new Set([1n]));
  });
});

describe('sale order counts (project_project.py:146-174)', () => {
  test('the orders of the lines, or the reinvoiced order, are counted and summed', () => {
    expect(
      computeSaleOrderCounts({
        saleOrderLineCount: 4,
        saleLineOrderIds: [100n, 100n, 101n],
        reinvoicedSaleOrderId: 200n,
        convertedAmountByOrderId: new Map([
          [100n, 50],
          [101n, 25],
        ]),
      }),
    ).toEqual({ saleOrderLineCount: 4, saleOrderCount: 2, saleOrderAmountTotal: 75 });
  });

  test('the reinvoiced order is the fallback when the lines have no order', () => {
    expect(
      computeSaleOrderCounts({
        saleOrderLineCount: 0,
        saleLineOrderIds: [],
        reinvoicedSaleOrderId: 200n,
        convertedAmountByOrderId: new Map([[200n, 10]]),
      }),
    ).toEqual({ saleOrderLineCount: 0, saleOrderCount: 1, saleOrderAmountTotal: 10 });
  });

  test('no orders leaves everything at zero', () => {
    expect(
      computeSaleOrderCounts({
        saleOrderLineCount: 0,
        saleLineOrderIds: [],
        reinvoicedSaleOrderId: null,
        convertedAmountByOrderId: new Map(),
      }),
    ).toEqual({ saleOrderLineCount: 0, saleOrderCount: 0, saleOrderAmountTotal: 0 });
  });

  test('invoice counts map the account counts onto the projects', () => {
    const counts = computeInvoiceCount(
      [
        { accountId: 5n, count: 3 },
        { accountId: 6n, count: 1 },
      ],
      [
        { id: 1n, accountId: 5n },
        { id: 2n, accountId: 6n },
        { id: 3n, accountId: null },
        { id: 4n, accountId: 7n },
      ],
    );
    expect(counts.get(1n)).toBe(3);
    expect(counts.get(2n)).toBe(1);
    expect(counts.get(3n)).toBe(0);
    expect(counts.get(4n)).toBe(0);
  });
});

describe('real cost (project_project.py:181-195)', () => {
  test('costs are absolute, revenue is added and the ratio is the cost share', () => {
    const values = computeRealCost(
      [
        { id: 1n, accountId: 1n },
        { id: 2n, accountId: 2n },
        { id: 3n, accountId: null },
        { id: 4n, accountId: 3n },
      ],
      new Map([
        [1n, -100],
        [2n, -100],
      ]),
      new Map([[1n, 50]]),
    );
    expect(values.get(1n)?.realCost).toBe(100);
    expect(values.get(1n)?.realCostRatio).toBeCloseTo((100 / 150) * 100);
    expect(values.get(2n)).toEqual({ realCost: 100, realCostRatio: 100 });
    expect(values.get(3n)).toEqual({ realCost: 0, realCostRatio: 0 });
    expect(values.get(4n)).toEqual({ realCost: 0, realCostRatio: 0 });
  });
});

describe('billable links and onchanges (project_project.py:208-237)', () => {
  test('a linked product or sale order blocks non-billable', () => {
    expect(checkAllowBillableProjects(true, false)).toBe(true);
    expect(checkAllowBillableProjects(false, true)).toBe(true);
    expect(checkAllowBillableProjects(false, false)).toBe(false);
  });

  test('a reinvoiced order fills an empty sale line', () => {
    expect(onchangeReinvoicedSaleOrderId(null, [3n, 4n])).toBe(3n);
    expect(onchangeReinvoicedSaleOrderId(5n, [3n])).toBe(5n);
    expect(onchangeReinvoicedSaleOrderId(null, [])).toBeNull();
  });

  test('a sale line fills an empty reinvoiced order', () => {
    expect(onchangeSaleLineId(null, 7n)).toBe(7n);
    expect(onchangeSaleLineId(5n, 7n)).toBe(5n);
    expect(onchangeSaleLineId(null, null)).toBeNull();
  });

  test('the partner field is hidden on non-billable projects', () => {
    expect(getHidePartner(true)).toBe(false);
    expect(getHidePartner(false)).toBe(true);
  });
});

describe('template to project (project_project.py:528-546)', () => {
  test('a template with linked products warns and unlinks them', () => {
    expect(hasTemplateUnlinkWarning(true, true)).toBe(true);
    expect(hasTemplateUnlinkWarning(false, true)).toBe(false);
    expect(hasTemplateUnlinkWarning(true, false)).toBe(false);
    expect(getTemplateToProjectConfirmationCallbacks(true)).toEqual({
      unlinkTemplateProducts: true,
    });
    expect(getTemplateToProjectConfirmationCallbacks(false)).toEqual({
      unlinkTemplateProducts: false,
    });
  });

  test('the default context whitelist is extended', () => {
    expect(getTemplateDefaultContextWhitelist(['a'])).toEqual([
      'a',
      'allow_billable',
      'from_sale_order_action',
    ]);
  });
});
