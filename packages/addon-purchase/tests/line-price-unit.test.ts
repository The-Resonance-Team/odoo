// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order_line.py:555-610
// (_compute_price_unit_and_date_planned_and_name), :612-618 (_reset_price_unit)
// and :201-204 (_compute_price_unit_discounted).
import { describe, expect, test } from 'bun:test';

import { computePurchaseLinePriceUnit, computePurchaseLinePriceUnitDiscounted } from '../index';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { PurchaseLinePriceUnitInput } from '../index';

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const pair: UnitOfMeasure = { id: 3n, factor: 2 };

const priceUnitInput = (
  overrides: Partial<PurchaseLinePriceUnitInput> = {},
): PurchaseLinePriceUnitInput => ({
  productId: 7,
  hasInvoiceLines: false,
  hasCompany: true,
  technicalPriceUnit: 90,
  priceUnit: 90,
  discount: 5,
  seller: null,
  uomMatchesOrigin: true,
  partnerMatchesOrigin: true,
  hasVendorPricelist: false,
  productStandardPrice: 10,
  productUom: unit,
  poLineUom: unit,
  sellerPriceUnit: 0,
  ...overrides,
});

describe('computePurchaseLinePriceUnit (_compute_price_unit_and_date_planned_and_name, :556-610)', () => {
  test('a productless line is unchanged', () => {
    expect(computePurchaseLinePriceUnit(priceUnitInput({ productId: null }))).toEqual({
      priceUnit: 90,
      technicalPriceUnit: 90,
      discount: 5,
    });
  });

  test('a billed line is unchanged', () => {
    expect(computePurchaseLinePriceUnit(priceUnitInput({ hasInvoiceLines: true }))).toEqual({
      priceUnit: 90,
      technicalPriceUnit: 90,
      discount: 5,
    });
  });

  test('a line without company is unchanged', () => {
    expect(computePurchaseLinePriceUnit(priceUnitInput({ hasCompany: false }))).toEqual({
      priceUnit: 90,
      technicalPriceUnit: 90,
      discount: 5,
    });
  });

  test('skip_uom_conversion leaves the line unchanged', () => {
    expect(computePurchaseLinePriceUnit(priceUnitInput({ skipUomConversion: true }))).toEqual({
      priceUnit: 90,
      technicalPriceUnit: 90,
      discount: 5,
    });
  });

  test('a manual price (technical differs from price) is unchanged', () => {
    expect(
      computePurchaseLinePriceUnit(priceUnitInput({ technicalPriceUnit: 90, priceUnit: 80 })),
    ).toEqual({ priceUnit: 80, technicalPriceUnit: 90, discount: 5 });
  });

  test('a price without a vendor pricelist is kept', () => {
    expect(
      computePurchaseLinePriceUnit(
        priceUnitInput({
          technicalPriceUnit: 90,
          priceUnit: 90,
          uomMatchesOrigin: true,
          partnerMatchesOrigin: true,
          hasVendorPricelist: false,
        }),
      ),
    ).toEqual({ priceUnit: 90, technicalPriceUnit: 90, discount: 5 });
  });

  test('a vendor pricelist resets the price to the standard price', () => {
    expect(
      computePurchaseLinePriceUnit(
        priceUnitInput({
          technicalPriceUnit: 90,
          priceUnit: 90,
          hasVendorPricelist: true,
        }),
      ),
    ).toEqual({ priceUnit: 10, technicalPriceUnit: 10, discount: 0 });
  });

  test('the standard price goes through UoM, tax fix, currency and tax mode in order', () => {
    const result = computePurchaseLinePriceUnit(
      priceUnitInput({
        technicalPriceUnit: 0,
        priceUnit: 0,
        productUom: unit,
        poLineUom: pair,
        fixStandardPriceTaxIncluded: (price) => price + 1,
        convertStandardPriceCurrency: (price) => price * 2,
        adaptStandardPrice: (price) => price / 10,
      }),
    );
    // 10 standard -> 20 in the line UoM -> 21 fixed -> 42 converted -> 4.2 adapted.
    expect(result.priceUnit).toBeCloseTo(4.2);
    expect(result.technicalPriceUnit).toBeCloseTo(4.2);
    expect(result.discount).toBe(0);
  });

  test('a seller price and discount replace the line values', () => {
    expect(
      computePurchaseLinePriceUnit(
        priceUnitInput({
          technicalPriceUnit: 0,
          priceUnit: 0,
          seller: { discount: 15 },
          sellerPriceUnit: 80,
        }),
      ),
    ).toEqual({ priceUnit: 80, technicalPriceUnit: 80, discount: 15 });
  });

  test('a seller with no discount stores zero', () => {
    expect(
      computePurchaseLinePriceUnit(priceUnitInput({ seller: {}, sellerPriceUnit: 80 })).discount,
    ).toBe(0);
  });
});

describe('computePurchaseLinePriceUnitDiscounted (_compute_price_unit_discounted, :202-204)', () => {
  test('price_unit * (1 - discount / 100)', () => {
    expect(computePurchaseLinePriceUnitDiscounted(100, 10)).toBe(90);
    expect(computePurchaseLinePriceUnitDiscounted(100, 0)).toBe(100);
  });
});
