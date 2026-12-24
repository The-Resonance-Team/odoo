import { describe, expect, test } from 'bun:test';

import {
  collectDiscountLines,
  collectSpecialProductTemplatesToArchive,
  collectSpecialProducts,
  computeGlobalDiscountSummary,
  computePosDiscountProductId,
  configsToDisableOnUninstall,
  isGlobalDiscountOrderLine,
  isPosDiscountInvoiceLine,
  selectDiscountTemplateToLoad,
} from '../index';

describe('special products', () => {
  // pos_config.py:31-34: base | all configured discount products | default xmlid product.
  test('collectSpecialProducts unions base, config and default ids in order', () => {
    expect(
      collectSpecialProducts(
        [1, 2],
        [{ discountProductId: 2 }, { discountProductId: 5 }, { discountProductId: null }],
        9,
      ),
    ).toEqual([1, 2, 5, 9]);
    expect(collectSpecialProducts([], [], null)).toEqual([]);
  });

  // product_template.py:13-17: archive default discount template too.
  test('collectSpecialProductTemplatesToArchive unions base and default template', () => {
    expect(collectSpecialProductTemplatesToArchive([3], 8)).toEqual([3, 8]);
    expect(collectSpecialProductTemplatesToArchive([3, 8], 8)).toEqual([3, 8]);
    expect(collectSpecialProductTemplatesToArchive([3], null)).toEqual([3]);
  });

  // product_template.py:6-11: metadata includes the discount template only if enabled and readable.
  test('selectDiscountTemplateToLoad requires enabled module and read access', () => {
    expect(
      selectDiscountTemplateToLoad({
        modulePosDiscount: true,
        discountProductTemplateId: 11,
        canReadDiscountTemplate: true,
      }),
    ).toBe(11);
    expect(
      selectDiscountTemplateToLoad({
        modulePosDiscount: false,
        discountProductTemplateId: 11,
        canReadDiscountTemplate: true,
      }),
    ).toBeNull();
    expect(
      selectDiscountTemplateToLoad({
        modulePosDiscount: true,
        discountProductTemplateId: 11,
        canReadDiscountTemplate: false,
      }),
    ).toBeNull();
    expect(
      selectDiscountTemplateToLoad({
        modulePosDiscount: true,
        discountProductTemplateId: null,
        canReadDiscountTemplate: true,
      }),
    ).toBeNull();
  });
});

describe('uninstall and settings compute', () => {
  // __init__.py:7-8: uninstall_hook clears module_pos_discount on enabled configs.
  test('configsToDisableOnUninstall returns only enabled config ids', () => {
    expect(
      configsToDisableOnUninstall([
        { id: 1, modulePosDiscount: true, companyId: null },
        { id: 2, modulePosDiscount: false, companyId: null },
        { id: 3, modulePosDiscount: true, companyId: 1 },
      ]),
    ).toEqual([1, 3]);
  });

  // res_config_settings.py:10-17: pos_config product or default, gated by module and company.
  test('computePosDiscountProductId prefers the config product then the default', () => {
    const configProduct = { id: 20, companyId: 1 };
    const defaultProduct = { id: 30, companyId: null };
    expect(
      computePosDiscountProductId(
        { companyId: 1, posModulePosDiscount: true, posConfigDiscountProduct: configProduct },
        defaultProduct,
      ),
    ).toBe(20);
    expect(
      computePosDiscountProductId(
        { companyId: 1, posModulePosDiscount: true, posConfigDiscountProduct: null },
        defaultProduct,
      ),
    ).toBe(30);
  });

  test('computePosDiscountProductId returns null when disabled, missing or company-mismatched', () => {
    // A configured product whose company mismatches yields False; Odoo only falls back
    // to the default product when the config product is empty.
    expect(
      computePosDiscountProductId(
        {
          companyId: 2,
          posModulePosDiscount: true,
          posConfigDiscountProduct: { id: 20, companyId: 1 },
        },
        { id: 30, companyId: 2 },
      ),
    ).toBeNull();
    expect(
      computePosDiscountProductId(
        {
          companyId: 1,
          posModulePosDiscount: false,
          posConfigDiscountProduct: null,
        },
        { id: 30, companyId: null },
      ),
    ).toBeNull();
    expect(
      computePosDiscountProductId(
        { companyId: 1, posModulePosDiscount: true, posConfigDiscountProduct: null },
        null,
      ),
    ).toBeNull();
  });
});

describe('report and invoice discount lines', () => {
  // report_sale_details.py:13-16: matching product lines, distinct orders, negated total.
  test('computeGlobalDiscountSummary counts distinct orders and negates the subtotal', () => {
    const lines = [
      { productId: 50, orderId: 1, orderDiscountProductId: 50, priceSubtotalIncl: -10 },
      { productId: 51, orderId: 1, orderDiscountProductId: 50, priceSubtotalIncl: 100 },
      { productId: 50, orderId: 2, orderDiscountProductId: 50, priceSubtotalIncl: -2.85 },
      { productId: 50, orderId: 2, orderDiscountProductId: 50, priceSubtotalIncl: -1.15 },
    ];
    expect(computeGlobalDiscountSummary(lines)).toEqual({
      globalDiscountNumber: 2,
      globalDiscountAmount: 14,
    });
    expect(
      isGlobalDiscountOrderLine({
        productId: 50,
        orderId: 1,
        orderDiscountProductId: 50,
        priceSubtotalIncl: 0,
      }),
    ).toBe(true);
    expect(
      isGlobalDiscountOrderLine({
        productId: 51,
        orderId: 1,
        orderDiscountProductId: 50,
        priceSubtotalIncl: 0,
      }),
    ).toBe(false);
    expect(computeGlobalDiscountSummary([])).toEqual({
      globalDiscountNumber: 0,
      globalDiscountAmount: 0,
    });
  });

  // account_move_line.py:9-17: POS discount product lines on moves with POS orders join the base.
  test('isPosDiscountInvoiceLine requires POS orders and a matching config discount product', () => {
    expect(
      isPosDiscountInvoiceLine({
        id: 4,
        productId: 50,
        posOrders: [{ configDiscountProductId: 50 }],
      }),
    ).toBe(true);
    expect(
      isPosDiscountInvoiceLine({
        id: 4,
        productId: 50,
        posOrders: [{ configDiscountProductId: 51 }],
      }),
    ).toBe(false);
    expect(isPosDiscountInvoiceLine({ id: 4, productId: 50, posOrders: [] })).toBe(false);
    expect(
      isPosDiscountInvoiceLine({
        id: 4,
        productId: null,
        posOrders: [{ configDiscountProductId: null }],
      }),
    ).toBe(false);
  });

  test('collectDiscountLines appends matching line ids once, preserving base order', () => {
    expect(
      collectDiscountLines(
        [1],
        [
          { id: 1, productId: 50, posOrders: [{ configDiscountProductId: 50 }] },
          { id: 2, productId: 50, posOrders: [{ configDiscountProductId: 50 }] },
          { id: 3, productId: 51, posOrders: [{ configDiscountProductId: 50 }] },
          { id: 2, productId: 50, posOrders: [{ configDiscountProductId: 50 }] },
        ],
      ),
    ).toEqual([1, 2]);
  });
});
