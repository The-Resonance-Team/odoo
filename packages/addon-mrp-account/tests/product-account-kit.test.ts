import { describe, expect, test } from 'bun:test';

import {
  computeStandardPriceFromBom,
  selectProductionAccount,
  selectTemplatesForBomCost,
  splitKitProductValuation,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/product.py:10-36,51-61,108-119.
// Odoo cases: test_valuation_layers.py:404-425 (kit products are not valued)
// and test_mrp_account.py:389-403 (button/action BoM cost).

describe('selectProductionAccount (product.py:10-26)', () => {
  test('a category production account wins even when empty', () => {
    expect(
      selectProductionAccount({
        hasCategory: true,
        categoryProductionAccountId: null,
        valuation: 'real_time',
        companyDefaultProductionAccountId: 5n,
      }),
    ).toBeNull();
  });

  test('without a category only a real-time product uses the company default', () => {
    const base = {
      hasCategory: false,
      categoryProductionAccountId: null,
      companyDefaultProductionAccountId: 5n,
    };
    expect(selectProductionAccount({ ...base, valuation: 'real_time' })).toBe(5n);
    expect(selectProductionAccount({ ...base, valuation: 'periodic' })).toBeNull();
    expect(
      selectProductionAccount({
        ...base,
        valuation: 'real_time',
        companyDefaultProductionAccountId: null,
      }),
    ).toBeNull();
  });
});

describe('selectTemplatesForBomCost (product.py:28-36)', () => {
  test('only single-variant templates with a BoM are recomputed', () => {
    expect(
      selectTemplatesForBomCost([
        { id: 1n, productVariantCount: 1, bomCount: 0 },
        { id: 2n, productVariantCount: 1, bomCount: 2 },
        { id: 3n, productVariantCount: 2, bomCount: 1 },
      ]),
    ).toEqual([2n]);
  });
});

describe('computeStandardPriceFromBom (product.py:51-61)', () => {
  test('the product BoM price wins', () => {
    expect(computeStandardPriceFromBom({ bomPrice: 10, byproductBomPrice: 5 })).toBe(10);
  });

  test('the byproduct BoM price is only written when truthy', () => {
    expect(computeStandardPriceFromBom({ bomPrice: null, byproductBomPrice: 5 })).toBe(5);
    expect(computeStandardPriceFromBom({ bomPrice: null, byproductBomPrice: 0 })).toBeNull();
  });

  test('no BoM means no write', () => {
    expect(computeStandardPriceFromBom({ bomPrice: null, byproductBomPrice: null })).toBeNull();
  });
});

describe('splitKitProductValuation (product.py:108-119)', () => {
  test('kits are excluded and zeroed', () => {
    expect(
      splitKitProductValuation([
        { id: 1n, isKit: false },
        { id: 2n, isKit: true },
        { id: 3n, isKit: false },
      ]),
    ).toEqual({
      nonKitProductIds: [1n, 3n],
      kitValuations: [{ productId: 2n, totalValue: 0, avgCost: 0 }],
    });
  });
});
