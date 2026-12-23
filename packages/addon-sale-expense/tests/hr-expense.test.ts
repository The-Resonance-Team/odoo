import { describe, expect, test } from 'bun:test';

import {
  canBeReinvoiced,
  computeSaleOrderId,
  getAnalyticDistributionResetIds,
  getExpenseIdsNeedingAnalyticAccount,
  getOpenSaleOrderAction,
  getSaleOrderAnalyticDistribution,
  getSplitValuesWithSaleOrder,
  planResetSolQuantities,
} from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/models/hr_expense.py (pinned
// 67611077d3ee): _compute_can_be_reinvoiced :36-39, _compute_sale_order_id
// :41-45, _onchange_sale_order_id :47-51, _sale_expense_reset_sol_quantities
// :53-66, _get_split_values :68-73, _do_approve :75-84, action_open_sale_order
// :86-96. Odoo cases: addons/sale_expense/tests/test_reinvoice.py:203-226
// (case 2), :263-284 (case 4), :317-338 (case 6), :339-409 (case 7),
// :410-451 (analytic distribution).

describe('canBeReinvoiced (_compute_can_be_reinvoiced, :36-39)', () => {
  test('sales price and cost policies reinvoice', () => {
    expect(canBeReinvoiced('sales_price')).toBe(true);
    expect(canBeReinvoiced('cost')).toBe(true);
  });

  test('no policy does not reinvoice', () => {
    expect(canBeReinvoiced('no')).toBe(false);
    expect(canBeReinvoiced(null)).toBe(false);
  });
});

describe('computeSaleOrderId (_compute_sale_order_id, :41-45)', () => {
  test('a reinvoicable expense keeps its order and line', () => {
    expect(
      computeSaleOrderId({ canBeReinvoiced: true, saleOrderId: 5n, saleOrderLineId: 6n }),
    ).toEqual({ saleOrderId: 5n, saleOrderLineId: 6n });
  });

  test('a non-reinvoicable expense loses both', () => {
    expect(
      computeSaleOrderId({ canBeReinvoiced: false, saleOrderId: 5n, saleOrderLineId: 6n }),
    ).toEqual({ saleOrderId: null, saleOrderLineId: null });
  });
});

describe('getAnalyticDistributionResetIds (_onchange_sale_order_id, :47-51)', () => {
  test('only the unprotected lines are reset', () => {
    expect(
      getAnalyticDistributionResetIds([
        { id: 1n, isProtected: true },
        { id: 2n, isProtected: false },
        { id: 3n, isProtected: false },
      ]),
    ).toEqual([2n, 3n]);
  });
});

describe('planResetSolQuantities (_sale_expense_reset_sol_quantities, :53-66)', () => {
  // test_reinvoice.py:203-226, :263-284, :317-338: quantities reset to 0 and
  // the expense unlinked; :339-409: only the lines of the reset expenses.
  test('resets the distinct sale order lines in first-occurrence order', () => {
    expect(
      planResetSolQuantities([
        { saleOrderLineId: 5n },
        { saleOrderLineId: 6n },
        { saleOrderLineId: 5n },
        { saleOrderLineId: null },
      ]),
    ).toEqual({
      saleOrderLineIds: [5n, 6n],
      values: {
        qtyDelivered: 0,
        productUomQty: 0,
        expenseIds: [{ operation: 'clear' }],
      },
    });
  });

  test('an expense without sale order line resets nothing', () => {
    expect(planResetSolQuantities([{ saleOrderLineId: null }]).saleOrderLineIds).toEqual([]);
  });
});

describe('getSplitValuesWithSaleOrder (_get_split_values, :68-73)', () => {
  // test_reinvoice.py:185-201: the split values of an expense carry its order.
  const splitValue = {
    name: 'Hotel',
    productId: 10n,
    totalAmountCurrency: 500,
    taxIds: [3],
    currencyId: 1n,
    companyId: 2n,
    analyticDistribution: null,
    employeeId: 20n,
    approvalState: 'submitted' as const,
    approvalDate: null,
    managerId: 7n,
    expenseId: 9n,
  };

  test('every split line carries the sale order', () => {
    expect(getSplitValuesWithSaleOrder([splitValue, splitValue], 5n)).toEqual([
      { ...splitValue, saleOrderId: 5n },
      { ...splitValue, saleOrderId: 5n },
    ]);
  });

  test('an empty sale order is null and the input is not mutated', () => {
    const input = [splitValue];
    expect(getSplitValuesWithSaleOrder(input, null)[0]?.saleOrderId).toBeNull();
    expect(input[0]).not.toHaveProperty('saleOrderId');
  });
});

describe('_do_approve analytic distribution (:75-84)', () => {
  test('an expense with a sale order and no distribution needs an account', () => {
    expect(
      getExpenseIdsNeedingAnalyticAccount([
        { id: 1n, saleOrderId: 5n, analyticDistribution: null },
        { id: 2n, saleOrderId: 5n, analyticDistribution: {} },
        { id: 3n, saleOrderId: 5n, analyticDistribution: { '7': 100 } },
        { id: 4n, saleOrderId: null, analyticDistribution: null },
      ]),
    ).toEqual([1n, 2n]);
  });

  test('the created account takes the whole distribution', () => {
    expect(getSaleOrderAnalyticDistribution(7n)).toEqual({ '7': 100 });
  });
});

describe('getOpenSaleOrderAction (action_open_sale_order, :86-96)', () => {
  test('builds the sale order form action', () => {
    expect(getOpenSaleOrderAction({ saleOrderId: 5n, displayName: 'S00005', viewId: 42n })).toEqual(
      {
        type: 'ir.actions.act_window',
        res_model: 'sale.order',
        views: [[42n, 'form']],
        view_mode: 'form',
        target: 'current',
        name: 'S00005',
        res_id: 5n,
      },
    );
  });
});
