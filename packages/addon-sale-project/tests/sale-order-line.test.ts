import { describe, expect, test } from 'bun:test';

import {
  analyticDistributionsEqual,
  computeSaleLineAnalyticDistribution,
  convertQtyCompanyHours,
  getEditableFormDefaults,
  getProductFromSolNameDomain,
  getProductServicePolicy,
  isProductUpdatableLocked,
  prepareInvoiceAnalyticDistribution,
  shouldResetCopiedAnalyticDistribution,
} from '../index';

// Odoo 20 source: sale_project/models/sale_order_line.py:20-116, :179-180,
// :277-279, :443-464. Odoo cases:
// sale_project/tests/test_sale_project.py::test_sale_order_line_view_form_editable
// asserts the service policy values and the qty_delivered readonly rules;
// test_analytic_distribution.py asserts the project accounts appended to a
// line distribution.

describe('product domain and simple decisions (sale_order_line.py:20-71)', () => {
  test('the product search is a service of the company or no company', () => {
    expect(getProductFromSolNameDomain('Service', 2n)).toEqual([
      { field: 'name', operator: 'ilike', value: 'Service' },
      { field: 'type', operator: '=', value: 'service' },
      { field: 'company_id', operator: 'in', value: [false, 2n] },
    ]);
  });

  test('the addon converts no quantity and accepts ordered_prepaid', () => {
    expect(convertQtyCompanyHours(7)).toBe(7);
    expect(getProductServicePolicy()).toEqual(['ordered_prepaid']);
  });

  test('a confirmed service line locks its product', () => {
    expect(isProductUpdatableLocked('service', 'sale')).toBe(true);
    expect(isProductUpdatableLocked('service', 'draft')).toBe(false);
    expect(isProductUpdatableLocked('consu', 'sale')).toBe(false);
  });
});

describe('editable form defaults (sale_order_line.py:27-64)', () => {
  const base = {
    fields: [] as readonly string[],
    orderId: 5n,
    canWriteOrder: true,
    projectId: null,
    projectSaleOrderId: null,
    projectSaleOrderWritable: false,
    orderFoundByProjectId: null,
    partnerId: 3n,
    companyId: null,
    envCompanyId: 1n,
  };

  test('a writable order is kept and the name is the new line name', () => {
    expect(getEditableFormDefaults(base)).toEqual({
      name: 'New Sales Order Item',
      orderId: 5n,
      discardOrderId: false,
      createOrderValues: null,
    });
  });

  test('an order the user cannot write is discarded', () => {
    expect(getEditableFormDefaults({ ...base, canWriteOrder: false }).discardOrderId).toBe(true);
    expect(getEditableFormDefaults({ ...base, canWriteOrder: false }).orderId).toBeNull();
  });

  test('an empty requested order is found from the project sale order', () => {
    expect(
      getEditableFormDefaults({
        ...base,
        fields: ['order_id'],
        orderId: null,
        projectId: 7n,
        projectSaleOrderId: 9n,
        projectSaleOrderWritable: true,
      }).orderId,
    ).toBe(9n);
  });

  test('a project without sale order searches another order of the project', () => {
    expect(
      getEditableFormDefaults({
        ...base,
        fields: ['order_id'],
        orderId: null,
        projectId: 7n,
        projectSaleOrderWritable: true,
        orderFoundByProjectId: 8n,
      }).orderId,
    ).toBe(8n);
  });

  test('without a found order the caller creates one with the project link', () => {
    expect(
      getEditableFormDefaults({ ...base, fields: ['order_id'], orderId: null, projectId: 7n }),
    ).toEqual({
      name: 'New Sales Order Item',
      orderId: null,
      discardOrderId: false,
      createOrderValues: { partnerId: 3n, companyId: 1n, projectIds: [7n] },
    });
  });

  test('the company falls back to the environment company', () => {
    expect(
      getEditableFormDefaults({
        ...base,
        fields: ['order_id'],
        orderId: null,
        companyId: 4n,
      }).createOrderValues,
    ).toEqual({ partnerId: 3n, companyId: 4n, projectIds: [] });
  });
});

describe('analytic distribution on a sale line (sale_order_line.py:95-116)', () => {
  const accounts = [
    { id: 1n, planId: 10n, rootPlanId: 10n },
    { id: 2n, planId: 20n, rootPlanId: 20n },
    { id: 3n, planId: 10n, rootPlanId: 10n },
  ];
  const base = {
    isProductLine: true,
    contextProjectId: null,
    productProjectId: null,
    orderProjectId: null,
    lineDistribution: null,
    baseDistribution: { '1': 100 },
    projectAccounts: [{ id: 3n, planId: 10n }],
    projectDistribution: { '3': 100 },
    accounts,
  };

  test('without a project the standard distribution is kept', () => {
    expect(computeSaleLineAnalyticDistribution(base)).toEqual({ '1': 100 });
    expect(computeSaleLineAnalyticDistribution({ ...base, isProductLine: false })).toEqual({
      '1': 100,
    });
  });

  const withProject = { ...base, orderProjectId: 9n };

  test('the project account is appended to each existing key', () => {
    expect(
      computeSaleLineAnalyticDistribution({ ...withProject, lineDistribution: { '2': 100 } }),
    ).toEqual({ '2,3': 100 });
  });

  test('an account of a plan already present is not added twice', () => {
    expect(
      computeSaleLineAnalyticDistribution({ ...withProject, lineDistribution: { '1': 100 } }),
    ).toEqual({ '1': 100 });
    expect(
      computeSaleLineAnalyticDistribution({ ...withProject, lineDistribution: { '1,2': 60 } }),
    ).toEqual({ '1,2': 60 });
  });

  test('an empty line distribution takes the project distribution', () => {
    expect(computeSaleLineAnalyticDistribution(withProject)).toEqual({ '3': 100 });
    expect(
      computeSaleLineAnalyticDistribution({ ...withProject, projectDistribution: null }),
    ).toEqual({});
  });

  test('the context project takes precedence over the product and order', () => {
    expect(
      computeSaleLineAnalyticDistribution({
        ...withProject,
        contextProjectId: 5n,
        productProjectId: 6n,
        orderProjectId: 7n,
        lineDistribution: { '2': 100 },
      }),
    ).toEqual({ '2,3': 100 });
  });

  test('the input distribution is not mutated', () => {
    const lineDistribution = { '2': 100 };
    computeSaleLineAnalyticDistribution({ ...withProject, lineDistribution });
    expect(lineDistribution).toEqual({ '2': 100 });
  });
});

describe('invoice line analytic distribution (sale_order_line.py:443-464)', () => {
  const base = {
    hasInvoiceValuesDistribution: false,
    lineDistribution: null,
    taskProjectAccountId: null,
    projectAccountId: null,
    isService: true,
    isExpense: false,
    matchingProjectAccountIds: [] as readonly bigint[],
  };

  test('an existing distribution is not overridden', () => {
    expect(
      prepareInvoiceAnalyticDistribution({ ...base, hasInvoiceValuesDistribution: true }),
    ).toBeNull();
    expect(
      prepareInvoiceAnalyticDistribution({ ...base, lineDistribution: { '1': 100 } }),
    ).toBeNull();
  });

  test('the task project account wins, then the line project account', () => {
    expect(
      prepareInvoiceAnalyticDistribution({
        ...base,
        taskProjectAccountId: 5n,
        projectAccountId: 6n,
      }),
    ).toEqual({ '5': 100 });
    expect(prepareInvoiceAnalyticDistribution({ ...base, projectAccountId: 6n })).toEqual({
      '6': 100,
    });
  });

  test('a single matching project account is used for a service line', () => {
    expect(
      prepareInvoiceAnalyticDistribution({ ...base, matchingProjectAccountIds: [7n] }),
    ).toEqual({ '7': 100 });
    expect(
      prepareInvoiceAnalyticDistribution({ ...base, matchingProjectAccountIds: [7n, 8n] }),
    ).toBeNull();
    expect(
      prepareInvoiceAnalyticDistribution({
        ...base,
        isExpense: true,
        matchingProjectAccountIds: [7n],
      }),
    ).toBeNull();
  });
});

describe('copy data (sale_order_line.py:160-165)', () => {
  test('distributions are compared by value, whatever the key order', () => {
    expect(analyticDistributionsEqual({ '1': 100, '2': 50 }, { '2': 50, '1': 100 })).toBe(true);
    expect(analyticDistributionsEqual({ '1': 100 }, { '1': 50 })).toBe(false);
    expect(analyticDistributionsEqual({ '1': 100 }, { '1': 100, '2': 0 })).toBe(false);
  });

  test('a null distribution only equals another null one, like False and a dict in Python', () => {
    expect(analyticDistributionsEqual(null, null)).toBe(true);
    expect(analyticDistributionsEqual(null, {})).toBe(false);
    expect(analyticDistributionsEqual({}, null)).toBe(false);
    expect(analyticDistributionsEqual({}, {})).toBe(true);
  });

  test('the copy drops the distribution the order project computes anyway', () => {
    expect(shouldResetCopiedAnalyticDistribution({ '1': 100 }, { '1': 100 })).toBe(true);
    expect(shouldResetCopiedAnalyticDistribution({ '1': 100 }, { '1': 50 })).toBe(false);
    expect(shouldResetCopiedAnalyticDistribution(null, {})).toBe(false);
  });
});
