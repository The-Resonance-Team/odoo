import { describe, expect, test } from 'bun:test';

import {
  checkOpenUiDiscountProduct,
  collectDiscountLines,
  collectSpecialProductTemplatesToArchive,
  collectSpecialProducts,
  computeGlobalDiscountSummary,
  computePosDiscountProductId,
  configsToDisableOnUninstall,
  DEFAULT_DISCOUNT_PRODUCT_VALUES,
  DEFAULT_DISCOUNT_PRODUCT_XMLID,
  DISCOUNT_PRODUCT_DOMAIN,
  DISCOUNT_PRODUCT_REQUIRED_MESSAGE,
  DiscountProductRequiredError,
  discountProductAllowedForCompany,
  isGlobalDiscountOrderLine,
  isPosDiscountInvoiceLine,
  planInstallDiscountProduct,
  POS_CONFIG_DISCOUNT_DEFAULTS,
  selectDiscountTemplateToLoad,
} from '../index';

describe('pos_discount defaults', () => {
  test('config fields and product record values', () => {
    expect(POS_CONFIG_DISCOUNT_DEFAULTS).toEqual({
      ifaceDiscount: false,
      discountPc: 10.0,
      discountProductId: null,
    });
    expect(DISCOUNT_PRODUCT_DOMAIN).toEqual([['sale_ok', '=', true]]);
    expect(DEFAULT_DISCOUNT_PRODUCT_XMLID).toBe('pos_discount.product_product_consumable');
    expect(DEFAULT_DISCOUNT_PRODUCT_VALUES).toEqual({
      name: 'Discount',
      availableInPos: false,
      standardPrice: 0,
      listPrice: 0,
      weight: 0,
      type: 'consu',
      categXmlid: 'product.product_category_services',
      uomXmlid: 'uom.product_uom_unit',
      defaultCode: 'DISC',
      purchaseOk: false,
    });
  });
});

describe('discountProductAllowedForCompany', () => {
  // pos_config.py:19-20: not product.company_id or product.company_id == conf.company_id
  test('product without a company is allowed for any config', () => {
    expect(discountProductAllowedForCompany({ id: 7, companyId: null }, 1)).toBe(true);
    expect(discountProductAllowedForCompany({ id: 7, companyId: null }, null)).toBe(true);
  });

  test('company-scoped product only matches its company', () => {
    expect(discountProductAllowedForCompany({ id: 7, companyId: 2 }, 2)).toBe(true);
    expect(discountProductAllowedForCompany({ id: 7, companyId: 2 }, 3)).toBe(false);
    expect(discountProductAllowedForCompany(null, 2)).toBe(false);
  });
});

describe('planInstallDiscountProduct', () => {
  // pos_config.py:16-21: default product only for module_pos_discount configs and company match.
  test('assigns the default product to enabled configs of the same company', () => {
    const product = { id: 50, companyId: null };
    const decisions = planInstallDiscountProduct(
      [
        { id: 1, modulePosDiscount: true, companyId: 9 },
        { id: 2, modulePosDiscount: false, companyId: 9 },
        { id: 3, modulePosDiscount: true, companyId: 9 },
      ],
      product,
    );
    expect(decisions).toEqual([
      { configId: 1, discountProductId: 50 },
      { configId: 2, discountProductId: null },
      { configId: 3, discountProductId: 50 },
    ]);
  });

  test('rejects a company-scoped product for another company and clears without product', () => {
    const configs = [
      { id: 1, modulePosDiscount: true, companyId: 1 },
      { id: 2, modulePosDiscount: true, companyId: 2 },
    ];
    expect(planInstallDiscountProduct(configs, { id: 50, companyId: 1 })).toEqual([
      { configId: 1, discountProductId: 50 },
      { configId: 2, discountProductId: null },
    ]);
    expect(planInstallDiscountProduct(configs, undefined)).toEqual([
      { configId: 1, discountProductId: null },
      { configId: 2, discountProductId: null },
    ]);
  });
});

describe('checkOpenUiDiscountProduct', () => {
  // pos_config.py:23-29: new session needs a discount product when the module is enabled.
  test('throws the Odoo UserError message when a new session has no product', () => {
    expect(() =>
      checkOpenUiDiscountProduct({
        hasCurrentSession: false,
        modulePosDiscount: true,
        discountProductId: null,
      }),
    ).toThrow(DISCOUNT_PRODUCT_REQUIRED_MESSAGE);
    try {
      checkOpenUiDiscountProduct({
        hasCurrentSession: false,
        modulePosDiscount: true,
        discountProductId: null,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DiscountProductRequiredError);
      expect((error as Error).name).toBe('DiscountProductRequiredError');
    }
  });

  test('does not throw with an existing session, disabled module or configured product', () => {
    expect(() =>
      checkOpenUiDiscountProduct({
        hasCurrentSession: true,
        modulePosDiscount: true,
        discountProductId: null,
      }),
    ).not.toThrow();
    expect(() =>
      checkOpenUiDiscountProduct({
        hasCurrentSession: false,
        modulePosDiscount: false,
        discountProductId: null,
      }),
    ).not.toThrow();
    expect(() =>
      checkOpenUiDiscountProduct({
        hasCurrentSession: false,
        modulePosDiscount: true,
        discountProductId: 12,
      }),
    ).not.toThrow();
  });
});
