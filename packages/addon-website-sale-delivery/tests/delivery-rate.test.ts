// Odoo 20 source: odoo-old/addons/website_sale/controllers/delivery.py:100-297
import { describe, expect, test } from 'bun:test';

import {
  applyRateTaxes,
  buildExpressCheckoutMethods,
  buildExpressCheckoutResponse,
  selectCheapestDeliveryMethodId,
  selectExpressCheckoutDeliveryMethods,
  sortDeliveryMethodsByPrice,
} from '../index';

describe('applyRateTaxes (controllers/delivery.py:276-297)', () => {
  const taxTotals = { totalExcluded: 10, totalIncluded: 12 };

  test('without taxes the rate price is kept', () => {
    expect(
      applyRateTaxes({
        success: true,
        price: 10,
        isExpressCheckoutFlow: false,
        taxDisplay: 'tax_excluded',
      }),
    ).toBe(10);
  });

  test('a tax-excluded website shows the excluded total', () => {
    expect(
      applyRateTaxes({
        success: true,
        price: 10,
        isExpressCheckoutFlow: false,
        taxDisplay: 'tax_excluded',
        taxTotals,
      }),
    ).toBe(10);
  });

  test('a tax-included website shows the included total', () => {
    expect(
      applyRateTaxes({
        success: true,
        price: 10,
        isExpressCheckoutFlow: false,
        taxDisplay: 'tax_included',
        taxTotals,
      }),
    ).toBe(12);
  });

  test('express checkout always shows the included total', () => {
    expect(
      applyRateTaxes({
        success: true,
        price: 10,
        isExpressCheckoutFlow: true,
        taxDisplay: 'tax_excluded',
        taxTotals,
      }),
    ).toBe(12);
  });

  test('a failed rate is untouched', () => {
    expect(
      applyRateTaxes({
        success: false,
        price: 10,
        isExpressCheckoutFlow: false,
        taxDisplay: 'tax_excluded',
        taxTotals,
      }),
    ).toBe(10);
  });
});

describe('selectExpressCheckoutDeliveryMethods (controllers/delivery.py:238-255)', () => {
  test('keeps successful non-location carriers with their price', () => {
    expect(
      selectExpressCheckoutDeliveryMethods([
        { id: 1, rate: { success: true, price: 5 } },
        { id: 2, rate: { success: false, price: 0 } },
        { id: 3, useLocations: true, rate: { success: true, price: 7 } },
        { id: 4, useLocations: false, rate: { success: true, price: 9 } },
        { id: 5, useLocations: null, rate: { success: true, price: 11 } },
      ]),
    ).toEqual([
      { id: 1, price: 5 },
      { id: 4, price: 9 },
      { id: 5, price: 11 },
    ]);
  });
});

describe('sortDeliveryMethodsByPrice (controllers/delivery.py:196-209)', () => {
  test('sorts by minor amount and keeps ties in input order', () => {
    expect(
      sortDeliveryMethodsByPrice([
        { id: 1, minorAmount: 500 },
        { id: 2, minorAmount: 100 },
        { id: 3, minorAmount: 500 },
      ]),
    ).toEqual([
      { id: 2, minorAmount: 100 },
      { id: 1, minorAmount: 500 },
      { id: 3, minorAmount: 500 },
    ]);
  });
});

describe('selectCheapestDeliveryMethodId (controllers/delivery.py:211-226)', () => {
  test('preselects the cheapest available method when another one is selected', () => {
    expect(
      selectCheapestDeliveryMethodId({
        sortedMethodIds: [2, 1],
        currentCarrierId: 1,
        availableMethodIds: [1, 2],
      }),
    ).toBe(2);
  });

  test('the current carrier is kept', () => {
    expect(
      selectCheapestDeliveryMethodId({
        sortedMethodIds: [2, 1],
        currentCarrierId: 2,
        availableMethodIds: [1, 2],
      }),
    ).toBeNull();
  });

  test('a cheapest method no longer available is not selected', () => {
    expect(
      selectCheapestDeliveryMethodId({
        sortedMethodIds: [2, 1],
        currentCarrierId: 1,
        availableMethodIds: [1],
      }),
    ).toBeNull();
  });

  test('no method at all selects nothing', () => {
    expect(
      selectCheapestDeliveryMethodId({ sortedMethodIds: [], availableMethodIds: [] }),
    ).toBeNull();
  });
});

describe('buildExpressCheckoutMethods and buildExpressCheckoutResponse (controllers/delivery.py:196-236)', () => {
  const toMinorUnits = (amount: number) => Math.round(amount * 100);
  const methods = buildExpressCheckoutMethods({
    methods: [
      { id: 1, name: 'Poste', description: 'Slow', price: 12.5 },
      { id: 2, name: 'Express', description: false, price: 5 },
    ],
    toMinorUnits,
  });

  test('methods are priced in minor units and sorted', () => {
    expect(methods).toEqual([
      { id: 2, name: 'Express', description: false, minorAmount: 500 },
      { id: 1, name: 'Poste', description: 'Slow', minorAmount: 1250 },
    ]);
  });

  test('the response carries the methods and the amount without delivery', () => {
    expect(
      buildExpressCheckoutResponse({ methods, amountWithoutDelivery: 40, toMinorUnits }),
    ).toEqual({ delivery_methods: methods, adjusted_minor_amount: 4000 });
  });
});
