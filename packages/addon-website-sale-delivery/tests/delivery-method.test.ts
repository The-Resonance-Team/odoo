// Odoo 20 source: odoo-old/addons/website_sale/models/sale_order.py:
// 461-513, 954-970, 1165-1207, 1411-1425.
import { describe, expect, test } from 'bun:test';

import {
  buildDeliveryMethodsDomain,
  planSetDeliveryMethod,
  planUpdateCartTaxesAndPrices,
  planVerifyCartAfterUpdate,
  PRICES_CHANGED_ALERT,
  selectDeliveryMethods,
  shouldRefreshDeliveryMethodOnAddressChange,
} from '../index';

describe('buildDeliveryMethodsDomain (sale_order.py:1195-1207)', () => {
  test('published carriers of the company', () => {
    expect(buildDeliveryMethodsDomain(7)).toEqual([
      ['website_published', '=', true],
      ['company_id', 'in', [7, false]],
    ]);
  });

  test('without a company the domain matches no company', () => {
    expect(buildDeliveryMethodsDomain()).toEqual([
      ['website_published', '=', true],
      ['company_id', '=', false],
    ]);
  });
});

describe('selectDeliveryMethods (sale_order.py:1206-1207)', () => {
  test('keeps only the carriers available for the order', () => {
    expect(selectDeliveryMethods([1, 2, 3], (id) => id !== 3)).toEqual([1, 2]);
  });
});

describe('planSetDeliveryMethod (sale_order.py:1165-1193)', () => {
  const success = { success: true, price: 5 };

  test('always removes the old delivery line', () => {
    expect(
      planSetDeliveryMethod({
        hasDeliverableProducts: false,
        enableDeliveryEstimate: false,
        estimatedDeliveryDays: [],
      }),
    ).toEqual({ removeDeliveryLine: true, deliveryLine: null, commitmentDate: undefined });
  });

  test('a failed rate sets no line', () => {
    expect(
      planSetDeliveryMethod({
        deliveryMethodId: 3,
        hasDeliverableProducts: true,
        rate: { success: false, price: 0 },
        enableDeliveryEstimate: false,
        estimatedDeliveryDays: [],
      }),
    ).toEqual({ removeDeliveryLine: true, deliveryLine: null, commitmentDate: undefined });
  });

  test('a successful rate sets the delivery line', () => {
    expect(
      planSetDeliveryMethod({
        deliveryMethodId: 3,
        hasDeliverableProducts: true,
        rate: success,
        enableDeliveryEstimate: false,
        estimatedDeliveryDays: [],
      }),
    ).toEqual({
      removeDeliveryLine: true,
      deliveryLine: { carrierId: 3, price: 5 },
      commitmentDate: undefined,
    });
  });

  test('an estimate with no current date picks the first offered day', () => {
    expect(
      planSetDeliveryMethod({
        deliveryMethodId: 3,
        hasDeliverableProducts: true,
        rate: success,
        enableDeliveryEstimate: true,
        estimatedDeliveryDays: ['2026-01-05', '2026-01-06'],
        commitmentDate: null,
      }),
    ).toEqual({
      removeDeliveryLine: true,
      deliveryLine: { carrierId: 3, price: 5 },
      commitmentDate: '2026-01-05',
    });
  });

  test('a still-offered date is kept', () => {
    expect(
      planSetDeliveryMethod({
        deliveryMethodId: 3,
        hasDeliverableProducts: true,
        rate: success,
        enableDeliveryEstimate: true,
        estimatedDeliveryDays: ['2026-01-05', '2026-01-06'],
        commitmentDate: '2026-01-06',
      }).commitmentDate,
    ).toBeUndefined();
  });

  test('a date no longer offered falls back to the earliest', () => {
    expect(
      planSetDeliveryMethod({
        deliveryMethodId: 3,
        hasDeliverableProducts: true,
        rate: success,
        enableDeliveryEstimate: true,
        estimatedDeliveryDays: ['2026-01-05', '2026-01-06'],
        commitmentDate: '2020-01-01',
      }).commitmentDate,
    ).toBe('2026-01-05');
  });

  test('an estimate without offered days clears the date', () => {
    expect(
      planSetDeliveryMethod({
        deliveryMethodId: 3,
        hasDeliverableProducts: true,
        rate: success,
        enableDeliveryEstimate: true,
        estimatedDeliveryDays: [],
        commitmentDate: '2026-01-05',
      }).commitmentDate,
    ).toBeNull();
  });
});

describe('planVerifyCartAfterUpdate (sale_order.py:954-970)', () => {
  test('a service-only cart removes the delivery line', () => {
    expect(
      planVerifyCartAfterUpdate({
        onlyServices: true,
        carrierId: 3,
        rate: { success: true, price: 5 },
      }),
    ).toEqual({ removeDeliveryLine: true });
  });

  test('a successful rate updates the delivery line price', () => {
    expect(
      planVerifyCartAfterUpdate({
        onlyServices: false,
        carrierId: 3,
        rate: { success: true, price: 5 },
      }),
    ).toEqual({ removeDeliveryLine: false, deliveryLinePrice: 5 });
  });

  test('a failed rate removes the delivery line', () => {
    expect(
      planVerifyCartAfterUpdate({
        onlyServices: false,
        carrierId: 3,
        rate: { success: false, price: 0 },
      }),
    ).toEqual({ removeDeliveryLine: true });
  });

  test('without a carrier nothing happens', () => {
    expect(planVerifyCartAfterUpdate({ onlyServices: false })).toEqual({
      removeDeliveryLine: false,
    });
  });
});

describe('shouldRefreshDeliveryMethodOnAddressChange (sale_order.py:509-513)', () => {
  test('needs a carrier, a shipping address change and deliverable products', () => {
    expect(
      shouldRefreshDeliveryMethodOnAddressChange({
        carrierId: 3,
        shippingAddressInFnames: true,
        hasDeliverableProducts: true,
      }),
    ).toBe(true);
    expect(
      shouldRefreshDeliveryMethodOnAddressChange({
        carrierId: null,
        shippingAddressInFnames: true,
        hasDeliverableProducts: true,
      }),
    ).toBe(false);
    expect(
      shouldRefreshDeliveryMethodOnAddressChange({
        carrierId: 3,
        shippingAddressInFnames: false,
        hasDeliverableProducts: true,
      }),
    ).toBe(false);
    expect(
      shouldRefreshDeliveryMethodOnAddressChange({
        carrierId: 3,
        shippingAddressInFnames: true,
        hasDeliverableProducts: false,
      }),
    ).toBe(false);
  });
});

describe('planUpdateCartTaxesAndPrices (sale_order.py:1411-1425)', () => {
  const compareAmounts = (left: number, right: number) => Math.sign(left - right);

  test('a changed total warns and a carrier is re-rated', () => {
    expect(
      planUpdateCartTaxesAndPrices({
        carrierId: 3,
        amountTotal: 120,
        initialAmount: 100,
        compareAmounts,
      }),
    ).toEqual({ recomputeDeliveryMethod: true, priceChanged: true, alert: PRICES_CHANGED_ALERT });
  });

  test('an unchanged total keeps quiet', () => {
    expect(
      planUpdateCartTaxesAndPrices({
        carrierId: 3,
        amountTotal: 100,
        initialAmount: 100,
        compareAmounts,
      }),
    ).toEqual({ recomputeDeliveryMethod: true, priceChanged: false });
  });

  test('no carrier is not re-rated', () => {
    expect(
      planUpdateCartTaxesAndPrices({ amountTotal: 120, initialAmount: 100, compareAmounts })
        .recomputeDeliveryMethod,
    ).toBe(false);
  });
});
