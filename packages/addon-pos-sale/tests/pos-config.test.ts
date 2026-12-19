// Odoo 20 source: odoo-old/addons/pos_sale/models/pos_config.py:34-96.
import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_SOL_PRODUCT_XMLID,
  DOWN_PAYMENT_PRODUCT_XMLID,
  collectSpecialProductIds,
  planDefaultProducts,
} from '../index';

describe('planDefaultProducts (_init_column_default_products, :40-96)', () => {
  test('both defaults exist: nothing to create', () => {
    expect(
      planDefaultProducts({
        hasDownPaymentProduct: true,
        hasSolProduct: true,
        categoryId: 3,
        uomId: 4,
      }),
    ).toEqual({ products: [], xmlids: [] });
  });

  test('both defaults are missing: two service products in Odoo order', () => {
    const plan = planDefaultProducts({
      hasDownPaymentProduct: false,
      hasSolProduct: false,
      categoryId: 3,
      uomId: 4,
    });
    expect(plan.xmlids).toEqual([DOWN_PAYMENT_PRODUCT_XMLID, DEFAULT_SOL_PRODUCT_XMLID]);
    expect(plan.products).toEqual([
      {
        name: 'Down Payment (POS)',
        availableInPos: false,
        listPrice: 0,
        type: 'service',
        taxIds: [],
        categoryId: 3,
        uomId: 4,
        purchaseOk: false,
      },
      {
        name: 'Default Product (POS)',
        availableInPos: false,
        listPrice: 0,
        type: 'service',
        taxIds: [],
        categoryId: 3,
        uomId: 4,
        purchaseOk: false,
      },
    ]);
  });

  test('only the missing default product is created', () => {
    const plan = planDefaultProducts({
      hasDownPaymentProduct: true,
      hasSolProduct: false,
      categoryId: null,
      uomId: null,
    });
    expect(plan.xmlids).toEqual([DEFAULT_SOL_PRODUCT_XMLID]);
    expect(plan.products).toHaveLength(1);
    expect(plan.products[0]!.name).toBe('Default Product (POS)');
    expect(plan.products[0]!.categoryId).toBeNull();
    expect(plan.products[0]!.uomId).toBeNull();
  });
});

describe('collectSpecialProductIds (_get_special_products, :34-38)', () => {
  test('both products of every config are unioned', () => {
    expect(
      collectSpecialProductIds([
        { downPaymentProductId: 1, defaultProductId: 2 },
        { downPaymentProductId: 2, defaultProductId: 3 },
        { downPaymentProductId: null, defaultProductId: null },
      ]),
    ).toEqual([1, 2, 3]);
  });
});
