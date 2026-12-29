import { describe, expect, test } from 'bun:test';

import {
  buildLandedCostCreateValues,
  buildLandedCostLineValues,
  computeCatalogLineVals,
  computeLandedCostLinePriceUnit,
  computeLandedCostLineSign,
  computeLandedCostsVisible,
  computeOnchangeIsLandedCostsLine,
  computeOnchangeProductLandedCostsLine,
  selectLandedCostLines,
  selectLandedCostPickingIds,
  selectLandedCostsViews,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/account_move.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/stock_landed_costs/tests/test_stock_landed_costs.py
// (test_landed_cost_in_move_line) and test_stockvaluationlayer.py
// (test_create_landed_cost_from_bill_multi_currencies).

describe('_compute_landed_costs_visible (:13-19)', () => {
  test('existing landed costs hide the button', () => {
    expect(computeLandedCostsVisible({ landedCostIds: [1n], lineIsLandedCostsLine: [true] })).toBe(
      false,
    );
  });

  test('a landed cost line shows it', () => {
    expect(
      computeLandedCostsVisible({ landedCostIds: [], lineIsLandedCostsLine: [false, true] }),
    ).toBe(true);
  });

  test('no landed cost line hides it', () => {
    expect(
      computeLandedCostsVisible({ landedCostIds: [], lineIsLandedCostsLine: [false, false] }),
    ).toBe(false);
  });
});

describe('button_create_landed_costs (:21-44)', () => {
  test('only landed cost lines are selected (:26)', () => {
    expect(
      selectLandedCostLines([
        { id: 1n, isLandedCostsLine: true },
        { id: 2n, isLandedCostsLine: false },
      ]),
    ).toEqual([{ id: 1n, isLandedCostsLine: true }]);
  });

  test('a vendor refund reverses the sign (:31)', () => {
    expect(computeLandedCostLineSign('in_invoice')).toBe(1);
    expect(computeLandedCostLineSign('in_refund')).toBe(-1);
    expect(computeLandedCostLineSign('out_invoice')).toBe(1);
  });

  test('the price unit is the signed company-currency subtotal (:39)', () => {
    expect(
      computeLandedCostLinePriceUnit({
        priceSubtotal: 5,
        currencyRate: 0.5,
        sign: 1,
        currencyRounding: 0.01,
      }),
    ).toBe(10);
    expect(
      computeLandedCostLinePriceUnit({
        priceSubtotal: 5,
        currencyRate: 0.5,
        sign: -1,
        currencyRounding: 0.01,
      }),
    ).toBe(-10);
  });

  test('a zero currency rate throws instead of returning Infinity', () => {
    expect(() =>
      computeLandedCostLinePriceUnit({
        priceSubtotal: 5,
        currencyRate: 0,
        sign: 1,
        currencyRounding: 0.01,
      }),
    ).toThrow('float division by zero');
  });

  test('one cost line per bill line, with the product split default (:35-41)', () => {
    expect(
      buildLandedCostLineValues({
        billLines: [
          {
            productId: 1n,
            productName: 'Landed Cost',
            expenseAccountId: 42n,
            priceSubtotal: 5,
            currencyRate: 0.5,
            splitMethodLandedCost: 'by_quantity',
          },
          {
            productId: 2n,
            productName: 'Other Cost',
            expenseAccountId: null,
            priceSubtotal: 10,
            currencyRate: 1,
            splitMethodLandedCost: null,
          },
        ],
        sign: 1,
        currencyRounding: 0.01,
      }),
    ).toEqual([
      {
        productId: 1n,
        name: 'Landed Cost',
        accountId: 42n,
        priceUnit: 10,
        splitMethod: 'by_quantity',
      },
      { productId: 2n, name: 'Other Cost', accountId: null, priceUnit: 10, splitMethod: 'equal' },
    ]);
  });

  test('the transfer selection keeps valued pickings once (:27-29)', () => {
    expect(
      selectLandedCostPickingIds([
        { id: 1n, moveIsValued: [false] },
        { id: 2n, moveIsValued: [true, false] },
        { id: 2n, moveIsValued: [true] },
        { id: 3n, moveIsValued: [false] },
      ]),
    ).toEqual([2n]);
  });

  test('the create values carry the bill, the transfers and the line commands (:32-42)', () => {
    const line = {
      productId: 1n,
      name: 'Landed Cost',
      accountId: 42n,
      priceUnit: 50,
      splitMethod: 'equal' as const,
    };
    expect(
      buildLandedCostCreateValues({ vendorBillId: 9n, pickingIds: [2n], costLines: [line] }),
    ).toEqual({ vendorBillId: 9n, pickingIds: [2n], costLines: [[0, 0, line]] });
  });
});

describe('action_view_landed_costs (:46-54)', () => {
  test('one landed cost opens its form', () => {
    expect(selectLandedCostsViews({ landedCostCount: 1, treeViewId: 77n })).toEqual([
      [false, 'form'],
    ]);
  });

  test('several offer the list, form and kanban views', () => {
    expect(selectLandedCostsViews({ landedCostCount: 2, treeViewId: 77n })).toEqual([
      [77n, 'list'],
      [false, 'form'],
      [false, 'kanban'],
    ]);
  });
});

describe('account.move.line extensions (:56-79)', () => {
  test('_catalog_prepare_new_line_vals mirrors the product flag (:56-60)', () => {
    expect(computeCatalogLineVals({ product_id: 5n }, true)).toEqual({
      product_id: 5n,
      is_landed_costs_line: true,
    });
  });

  test('_onchange_product_id_landed_costs follows the product (:69-74)', () => {
    expect(computeOnchangeProductLandedCostsLine(true)).toBe(true);
    expect(computeOnchangeProductLandedCostsLine(false)).toBe(false);
  });

  test('_onchange_is_landed_costs_line only keeps a service (:76-79)', () => {
    expect(
      computeOnchangeIsLandedCostsLine({
        isLandedCostsLine: true,
        hasProduct: true,
        productType: 'consu',
      }),
    ).toBe(false);
    expect(
      computeOnchangeIsLandedCostsLine({
        isLandedCostsLine: true,
        hasProduct: true,
        productType: 'service',
      }),
    ).toBe(true);
    expect(
      computeOnchangeIsLandedCostsLine({
        isLandedCostsLine: true,
        hasProduct: false,
        productType: 'consu',
      }),
    ).toBe(true);
    expect(
      computeOnchangeIsLandedCostsLine({
        isLandedCostsLine: false,
        hasProduct: true,
        productType: 'consu',
      }),
    ).toBe(false);
  });
});
