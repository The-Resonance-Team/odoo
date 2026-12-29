// Odoo 20 source: odoo-old/addons/sale_stock_margin/models/sale_order_line.py
// and sale/models/sale_order_line.py:2224-2240.
// Cases derive from odoo-old/addons/sale_stock_margin/tests/test_sale_stock_margin.py.
import { describe, expect, test } from 'bun:test';

import { computeSaleStockMarginPurchasePrice, convertToSolCurrency } from '../index';

import {
  COMPANY_1,
  COMPANY_2,
  DAY,
  EUR,
  PACK_OF_6,
  UNIT,
  USD,
  conversion,
  lineInput,
  rates,
} from './fixtures';

describe('computeSaleStockMarginPurchasePrice: delegation and keep', () => {
  test('no valued moves delegates to sale_margin super (sale_order_line.py:16-17)', () => {
    for (const moveStates of [[], ['draft'], ['cancel'], ['cancel', 'draft']]) {
      expect(computeSaleStockMarginPurchasePrice(lineInput({ moveStates }))).toEqual({
        kind: 'delegate',
      });
    }
  });

  test('standard cost with a regular ordered line keeps its existing cost (:18, :33-36)', () => {
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({ costMethod: 'standard', productUomQty: 2, qtyDelivered: 1 }),
      ),
    ).toEqual({ kind: 'keep' });
  });

  test('standard cost line added from delivery delegates to super (:33-35)', () => {
    // test_add_standard_product_on_delivery_cost_on_sale_order (:404).
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({ costMethod: 'standard', productUomQty: 0, qtyDelivered: 10 }),
      ),
    ).toEqual({ kind: 'delegate' });
  });

  test('missing cost method behaves like standard cost (:18)', () => {
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({ costMethod: null, productUomQty: 0, qtyDelivered: 10 }),
      ),
    ).toEqual({ kind: 'delegate' });
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({ costMethod: null, productUomQty: 1, qtyDelivered: 0 }),
      ),
    ).toEqual({ kind: 'keep' });
  });
});

describe('computeSaleStockMarginPurchasePrice: valuation blend', () => {
  test('non-standard cost with no delivery uses standard price (:23-24)', () => {
    // test_sale_stock_margin_1 (:107), before delivery.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({ costMethod: 'fifo', standardPrice: 35, productUomQty: 1, qtyDelivered: 0 }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 35 });
  });

  test('negative delivered quantity falls back to standard price (:23-24)', () => {
    // test_avco_zero_quantity (:567), after the return.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          costMethod: 'average',
          standardPrice: 33,
          priceUnitFromDelivery: 40,
          productUomQty: 1,
          qtyDelivered: -2,
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 33 });
  });

  test('full delivery uses only the delivery unit price (:25-27)', () => {
    // test_sale_stock_margin_2 (:127), after delivery of 2 units.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          costMethod: 'fifo',
          standardPrice: 19.5,
          priceUnitFromDelivery: 24.5,
          productUomQty: 2,
          qtyDelivered: 2,
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 24.5 });
  });

  test('over-delivery clamps the standard-price quantity to zero (:26)', () => {
    // test_avco_calc (:521), third step: qty_delivered 3 > ordered 2.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          costMethod: 'average',
          standardPrice: 75,
          priceUnitFromDelivery: 60,
          productUomQty: 2,
          qtyDelivered: 3,
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 60 });
  });

  test('AVCO line added from delivery still computes (standard-price branch is skipped)', () => {
    // test_add_avco_product_on_delivery_cost_on_sale_order (:432).
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          costMethod: 'average',
          standardPrice: 10,
          priceUnitFromDelivery: 10,
          productUomQty: 0,
          qtyDelivered: 10,
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 10 });
  });

  test('final UoM conversion converts from product UoM to line UoM (:28)', () => {
    // test_avco_different_uom (:465): standard price 1 per unit, pack of 6.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({ standardPrice: 1, productUom: UNIT, lineUom: PACK_OF_6 }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 6 });
  });

  test('converts the computed cost to the SO currency after UoM conversion (:29-32)', () => {
    // test_so_and_multicurrency (:254) with an AVCO line cost 100 in company USD.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          standardPrice: 50,
          conversion: conversion({ fromCurrencyId: USD, toCurrencyId: EUR, rateRows: rates(1, 2) }),
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 100 });
  });

  test('uses the line company rates for conversion (with_company, :14)', () => {
    // test_so_and_multicompany (:278): company 2 has its own USD->EUR rate 3.
    expect(
      computeSaleStockMarginPurchasePrice(
        lineInput({
          standardPrice: 100,
          conversion: conversion({
            fromCurrencyId: USD,
            toCurrencyId: EUR,
            rootCompanyId: COMPANY_2,
            rateRows: [
              ...rates(1, 3, COMPANY_2),
              { currency: EUR, company: COMPANY_1, day: DAY, rate: 2 },
            ],
          }),
        }),
      ),
    ).toEqual({ kind: 'delivery', purchasePrice: 300 });
  });
});

describe('convertToSolCurrency (sale/models/sale_order_line.py:2224-2240)', () => {
  test('no conversion when a currency is missing or both are equal', () => {
    expect(convertToSolCurrency({ amount: 12.5, ...conversion() })).toBe(12.5);
    expect(
      convertToSolCurrency({
        amount: 12.5,
        ...conversion({ fromCurrencyId: null, toCurrencyId: EUR, rateRows: rates(1, 2) }),
      }),
    ).toBe(12.5);
    expect(
      convertToSolCurrency({
        amount: 12.5,
        ...conversion({ fromCurrencyId: USD, toCurrencyId: null, rateRows: rates(1, 2) }),
      }),
    ).toBe(12.5);
  });

  test('USD to EUR with rate 2 is unrounded (round=False)', () => {
    expect(
      convertToSolCurrency({
        amount: 100,
        ...conversion({ fromCurrencyId: USD, toCurrencyId: EUR, rateRows: rates(1, 2) }),
      }),
    ).toBe(200);
  });

  test('zero amount stays zero even with differing currencies', () => {
    expect(
      convertToSolCurrency({
        amount: 0,
        ...conversion({ fromCurrencyId: USD, toCurrencyId: EUR, rateRows: rates(1, 2) }),
      }),
    ).toBe(0);
  });
});
