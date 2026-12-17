// Odoo 20 source: odoo-old/addons/sale_purchase/models/sale_order_line.py.
// Odoo case: addons/sale_purchase/tests/test_sale_purchase.py
// test_uom_conversion converts the sold quantity to the seller UoM.
import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computePurchaseDateOrder,
  computePurchaseLineDatePlanned,
  computePurchaseLineDescription,
  computePurchaseLineQuantity,
  computePurchaseServicePriceAndTaxes,
} from '../index';

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };
const packOf6: UnitOfMeasure = { id: 3n, factor: 6 };

describe('dates (_purchase_get_date_order, :114-117 and date_planned, :166-212)', () => {
  test('the supplier delay is subtracted from the commitment date', () => {
    expect(
      computePurchaseDateOrder({
        commitmentDate: '2026-01-10 08:00:00',
        now: '2026-02-01 00:00:00',
        delayDays: 3,
      }),
    ).toBe('2026-01-07 08:00:00');
  });

  test('without a commitment date, now is used', () => {
    expect(
      computePurchaseDateOrder({ commitmentDate: null, now: '2026-02-01 00:00:00', delayDays: 5 }),
    ).toBe('2026-01-27 00:00:00');
  });

  test('the planned date is the order date plus the delay', () => {
    expect(computePurchaseLineDatePlanned({ dateOrder: '2026-01-10 08:00:00', delayDays: 5 })).toBe(
      '2026-01-15 08:00:00',
    );
  });
});

describe('computePurchaseLineQuantity (_purchase_service_prepare_line_values, :166-189)', () => {
  test('the sold quantity converts to the seller UoM (test_uom_conversion)', () => {
    expect(
      computePurchaseLineQuantity({
        productUomQty: 7,
        forcedQuantity: null,
        saleUom: dozen,
        productUom: dozen,
        sellerUom: unit,
        precisionDigits: 2,
      }),
    ).toBe(84);
  });

  test('a forced quantity replaces the sale quantity', () => {
    expect(
      computePurchaseLineQuantity({
        productUomQty: 7,
        forcedQuantity: 2,
        saleUom: dozen,
        productUom: dozen,
        sellerUom: unit,
        precisionDigits: 2,
      }),
    ).toBe(24);
  });

  test('a second conversion happens when the seller UoM differs from the product one', () => {
    expect(
      computePurchaseLineQuantity({
        productUomQty: 7,
        forcedQuantity: null,
        saleUom: dozen,
        productUom: dozen,
        sellerUom: packOf6,
        precisionDigits: 2,
      }),
    ).toBe(14);
  });
});

describe('computePurchaseServicePriceAndTaxes (_purchase_service_get_price_unit_and_taxes, :143-156)', () => {
  test('without a seller the price is zero', () => {
    expect(
      computePurchaseServicePriceAndTaxes({
        seller: null,
        purchaseCurrencyId: 1n,
        supplierTaxIds: [],
      }),
    ).toEqual({ priceUnit: 0, taxIds: [] });
  });

  test('the seller price is fixed then converted to the purchase currency', () => {
    expect(
      computePurchaseServicePriceAndTaxes({
        seller: { price: 100, currencyId: 2n, uomId: 1n, delay: 1, discount: 30, partnerId: 3n },
        purchaseCurrencyId: 1n,
        fixTaxIncludedPrice: (price) => price * 1.1,
        convertCurrency: (price) => price / 2,
        supplierTaxIds: [],
      }).priceUnit,
    ).toBeCloseTo(55);
  });

  test('the same currency is not converted', () => {
    expect(
      computePurchaseServicePriceAndTaxes({
        seller: { price: 10, currencyId: 1n, uomId: 1n, delay: 0, discount: 0, partnerId: 3n },
        purchaseCurrencyId: 1n,
        convertCurrency: () => {
          throw new Error('must not convert');
        },
        supplierTaxIds: [],
      }).priceUnit,
    ).toBe(10);
  });

  test('supplier taxes are mapped by the fiscal position', () => {
    expect(
      computePurchaseServicePriceAndTaxes({
        seller: null,
        purchaseCurrencyId: null,
        supplierTaxIds: [1, 2],
        fiscalPosition: { id: 10, taxMap: new Map([[1, [11]]]) },
      }).taxIds,
    ).toEqual([11, 2]);
  });
});

describe('computePurchaseLineDescription (_purchase_service_get_product_description, :158-164)', () => {
  test('the purchase description then the variant description', () => {
    expect(
      computePurchaseLineDescription({
        purchaseDescription: 'Vendor text',
        variantDescription: '\nColor: red',
      }),
    ).toBe('Vendor text\nColor: red');
  });

  test('missing parts are empty', () => {
    expect(
      computePurchaseLineDescription({ purchaseDescription: null, variantDescription: null }),
    ).toBe('');
    expect(
      computePurchaseLineDescription({
        purchaseDescription: 'Only vendor',
        variantDescription: null,
      }),
    ).toBe('Only vendor');
  });
});
