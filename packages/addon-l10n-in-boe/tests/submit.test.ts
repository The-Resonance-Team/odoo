import { describe, expect, test } from 'bun:test';

import {
  buildBoeBillValues,
  buildBoeInvoiceLineValues,
  buildBoeLandedCostValues,
  buildValuationAdjustmentLines,
  checkCostMethods,
  CUSTOM_DUTY_PRODUCT_XMLID,
  customDutyProductValues,
  groupBoeTaxes,
  LANDED_COST_COST_METHOD_ERROR,
  shippingBillValues,
} from '@odoo/addon-l10n-in-boe';

const DUTY_PRODUCT = { productId: 44, productName: 'Custom Duty', accountId: 33 };

describe('checkCostMethods', () => {
  test('FIFO and average costing pass', () => {
    expect(checkCostMethods([])).toBeNull();
    expect(
      checkCostMethods([{ productCostMethod: 'fifo' }, { productCostMethod: 'average' }]),
    ).toBeNull();
  });

  test('any other method returns the two-line Odoo message', () => {
    expect(
      checkCostMethods([{ productCostMethod: 'fifo' }, { productCostMethod: 'standard' }]),
    ).toBe(LANDED_COST_COST_METHOD_ERROR);
    expect(LANDED_COST_COST_METHOD_ERROR).toBe(
      'You cannot apply landed costs on the chosen transfers\n' +
        'Landed costs can only be applied for products with FIFO or average costing method.',
    );
  });
});

describe('groupBoeTaxes', () => {
  test('groups by tax set, sums assessable plus duty, and totals assessable', () => {
    const groups = groupBoeTaxes([
      { assessableValue: 2000, customDuty: 500, taxIds: [9] },
      { assessableValue: 100, customDuty: 0, taxIds: [9] },
      { assessableValue: 50, customDuty: 10, taxIds: [] },
    ]);
    expect(groups.groups).toEqual([
      { taxIds: [9], amount: 2600 },
      { taxIds: [], amount: 60 },
    ]);
    expect(groups.totalAssessable).toBe(2150);
  });

  test('the same tax set in another order is one group', () => {
    const groups = groupBoeTaxes([
      { assessableValue: 100, customDuty: 0, taxIds: [9, 5] },
      { assessableValue: 100, customDuty: 0, taxIds: [5, 9] },
    ]);
    expect(groups.groups).toEqual([{ taxIds: [9, 5], amount: 200 }]);
  });

  test('no lines is empty', () => {
    expect(groupBoeTaxes([])).toEqual({ groups: [], totalAssessable: 0 });
  });
});

describe('buildBoeInvoiceLineValues', () => {
  test('one landed-cost line per tax group, then the assessable deduction', () => {
    const groups = groupBoeTaxes([
      { assessableValue: 2000, customDuty: 500, taxIds: [9] },
      { assessableValue: 100, customDuty: 0, taxIds: [9] },
      { assessableValue: 50, customDuty: 10, taxIds: [] },
    ]);
    // Odoo's vector: 2500 taxed line and -2000 deduction for one 2000 line.
    expect(buildBoeInvoiceLineValues(groups, DUTY_PRODUCT)).toEqual([
      {
        productId: 44,
        quantity: 1,
        accountId: 33,
        priceUnit: 2600,
        taxIds: [9],
        isLandedCostsLine: true,
      },
      {
        productId: 44,
        quantity: 1,
        accountId: 33,
        priceUnit: 60,
        taxIds: [],
        isLandedCostsLine: true,
      },
      {
        productId: 44,
        name: 'Custom Duty (Assessable Value Deduction)',
        quantity: 1,
        accountId: 33,
        priceUnit: -2150,
        taxIds: [],
        isLandedCostsLine: true,
      },
    ]);
  });

  test('the deduction line is skipped when the assessable total is zero', () => {
    const groups = groupBoeTaxes([{ assessableValue: 0, customDuty: 500, taxIds: [9] }]);
    expect(buildBoeInvoiceLineValues(groups, DUTY_PRODUCT)).toEqual([
      {
        productId: 44,
        quantity: 1,
        accountId: 33,
        priceUnit: 500,
        taxIds: [9],
        isLandedCostsLine: true,
      },
    ]);
  });
});

describe('shippingBillValues and buildBoeBillValues', () => {
  const shipping = {
    shippingBillNumber: 'BOE12345',
    shippingBillDate: '2026-01-15',
    shippingPortCodeId: 7,
  };

  test('the three shipping bill fields', () => {
    expect(shippingBillValues(shipping)).toEqual({
      l10nInShippingBillNumber: 'BOE12345',
      l10nInShippingBillDate: '2026-01-15',
      l10nInShippingPortCodeId: 7,
    });
  });

  test('the BOE vendor bill values use the shipping date, or today', () => {
    const invoiceLines = buildBoeInvoiceLineValues(groupBoeTaxes([]), DUTY_PRODUCT);
    expect(buildBoeBillValues({ ...shipping, invoiceLines, today: '2026-12-22' })).toEqual({
      moveType: 'in_invoice',
      invoiceDate: '2026-01-15',
      date: '2026-01-15',
      ref: 'BOE12345',
      invoiceLineIds: invoiceLines,
      l10nInShippingBillNumber: 'BOE12345',
      l10nInShippingBillDate: '2026-01-15',
      l10nInShippingPortCodeId: 7,
    });
    const undated = buildBoeBillValues({
      ...shipping,
      shippingBillDate: null,
      invoiceLines,
      today: '2026-12-22',
    });
    expect([undated.invoiceDate, undated.date]).toEqual(['2026-12-22', '2026-12-22']);
    expect(undated.l10nInShippingBillDate).toBeNull();
  });
});

describe('buildBoeLandedCostValues', () => {
  const input = {
    vendorBillId: 88,
    pickingIds: [301],
    productId: 44,
    productName: 'Custom Duty',
    accountId: 33,
    splitMethod: null,
    totalCustomDuty: 500,
  };

  test('one cost line for the custom duty, split equal by default', () => {
    expect(buildBoeLandedCostValues(input)).toEqual({
      vendorBillId: 88,
      pickingIds: [301],
      costLines: [
        {
          productId: 44,
          name: 'Custom Duty',
          accountId: 33,
          splitMethod: 'equal',
          priceUnit: 500,
        },
      ],
    });
  });

  test('the product split method wins when set', () => {
    expect(
      buildBoeLandedCostValues({ ...input, splitMethod: 'by_quantity' }).costLines[0].splitMethod,
    ).toBe('by_quantity');
  });
});

describe('buildValuationAdjustmentLines', () => {
  test('one line per BOE line with a stock move and a non-zero custom duty', () => {
    expect(
      buildValuationAdjustmentLines(
        [
          {
            stockMoveId: 301,
            stockMoveQuantity: 10,
            productId: 12,
            assessableValue: 2000,
            customDuty: 500,
          },
          {
            stockMoveId: null,
            stockMoveQuantity: 0,
            productId: 13,
            assessableValue: 100,
            customDuty: 50,
          },
          {
            stockMoveId: 302,
            stockMoveQuantity: 2,
            productId: 14,
            assessableValue: 100,
            customDuty: 0,
          },
        ],
        { landedCostId: 71, costLineId: 72 },
      ),
    ).toEqual([
      {
        costId: 71,
        costLineId: 72,
        moveId: 301,
        productId: 12,
        quantity: 10,
        formerCost: 2000,
        additionalLandedCost: 500,
      },
    ]);
    expect(buildValuationAdjustmentLines([], { landedCostId: 71, costLineId: 72 })).toEqual([]);
  });
});

describe('customDutyProductValues', () => {
  test('the xmlid and the create values from the Odoo method', () => {
    expect(CUSTOM_DUTY_PRODUCT_XMLID).toBe('l10n_in_boe.product_custom_duty');
    expect(customDutyProductValues()).toEqual({
      name: 'Custom Duty',
      type: 'service',
      purchaseOk: true,
      saleOk: false,
      landedCostOk: true,
      taxesId: [],
      supplierTaxesId: [],
    });
    expect(customDutyProductValues('Droits de douane').name).toBe('Droits de douane');
  });
});
