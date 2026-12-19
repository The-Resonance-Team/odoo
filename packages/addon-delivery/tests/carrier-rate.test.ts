// Odoo 20 sources:
//   odoo-old/addons/delivery/models/delivery_carrier.py
//   odoo-old/addons/delivery/tests/test_delivery_cost.py
import { describe, expect, test } from 'bun:test';

import {
  applyCarrierMargins,
  computeBaseOnRuleRateShipment,
  computeCarrierDisplayName,
  computeDeliveryCost,
  computeFixedRateShipment,
  convertCarrierCurrency,
  planRateShipment,
} from '../index';

const identityConvert = (amount: number) => amount;

describe('_apply_margins (delivery_carrier.py:387-400)', () => {
  test('fixed carriers ignore margins (test_fixed_price_margins)', () => {
    expect(
      applyCarrierMargins({
        deliveryType: 'fixed',
        price: 5,
        margin: 4.2,
        fixedMargin: 100,
        fixedMarginInSaleCurrency: 100,
      }),
    ).toBe(5);
  });

  test('other carriers add the percentage and the fixed margin', () => {
    expect(
      applyCarrierMargins({ deliveryType: 'base_on_rule', price: 10, margin: 0.1, fixedMargin: 2 }),
    ).toBe(13);
  });
});

describe('_compute_currency (delivery_carrier.py:550-565)', () => {
  test('equal currencies are the identity, otherwise the converted amount', () => {
    const convert = (amount: number, from: bigint, to: bigint) => {
      expect([from, to]).toEqual([2n, 1n]);
      return amount * 2;
    };
    expect(
      convertCarrierCurrency({
        price: 5,
        companyCurrencyId: 1n,
        orderCurrencyId: 1n,
        conversion: 'pricelist_to_company',
        convert,
      }),
    ).toBe(5);
    expect(
      convertCarrierCurrency({
        price: 5,
        companyCurrencyId: 1n,
        orderCurrencyId: 2n,
        conversion: 'pricelist_to_company',
        convert,
      }),
    ).toBe(10);
  });
});

describe('rate_shipment (delivery_carrier.py:402-453)', () => {
  const base = {
    deliveryType: 'fixed' as const,
    margin: 0,
    fixedMargin: 0,
    orderCurrencyRounding: 0.01,
    orderCurrencyId: 1n,
    companyCurrencyId: 1n,
    convert: identityConvert,
    amountTotalWithoutDelivery: 100,
    computeTaxIncludedPrice: (price: number) => price,
  };

  test('no provider method gives the unavailable error', () => {
    expect(planRateShipment(base)).toEqual({
      success: false,
      price: 0,
      error_message: 'Error: this delivery method is not available.',
      warning_message: false,
    });
  });

  test('a successful rate is margined, rounded and keeps the carrier price', () => {
    const result = planRateShipment({
      ...base,
      deliveryType: 'base_on_rule',
      margin: 0.1,
      fixedMargin: 2,
      orderCurrencyId: 2n,
      convert: (amount) => amount * 2,
      rateShipment: () => ({ success: true, price: 10, warning_message: false }),
    });
    // 10 * 1.1 + (2 * 2) = 15
    expect(result.price).toBe(15);
    expect(result.carrier_price).toBe(15);
    expect(result.success).toBe(true);
  });

  test('the tax-included unit price is applied before the margin', () => {
    const result = planRateShipment({
      ...base,
      computeTaxIncludedPrice: (price) => price * 1.1,
      rateShipment: () => ({ success: true, price: 10 }),
    });
    expect(result.price).toBe(11);
  });

  test('free over zeroes the price and warns, except for rule-based carriers', () => {
    const free = planRateShipment({
      ...base,
      freeOver: true,
      amount: 1000,
      amountTotalWithoutDelivery: 1200,
      rateShipment: () => ({ success: true, price: 10 }),
    });
    expect(free.price).toBe(0);
    expect(free.warning_message).toBe(
      'The shipping is free since the order amount exceeds 1000.00.',
    );
    expect(free.carrier_price).toBe(10);

    const ruleBased = planRateShipment({
      ...base,
      deliveryType: 'base_on_rule',
      freeOver: true,
      amount: 1000,
      amountTotalWithoutDelivery: 1200,
      rateShipment: () => ({ success: true, price: 10 }),
    });
    expect(ruleBased.price).toBe(10);
  });

  test('the order total is converted for the free-over comparison', () => {
    const result = planRateShipment({
      ...base,
      freeOver: true,
      amount: 1000,
      amountTotalWithoutDelivery: 500,
      orderCurrencyId: 2n,
      convert: (amount) => amount * 2,
      rateShipment: () => ({ success: true, price: 10 }),
    });
    expect(result.price).toBe(0);
  });
});

describe('fixed and rule-based rate shipments (delivery_carrier.py:501-548)', () => {
  test('fixed: the address must match', () => {
    expect(computeFixedRateShipment({ addressMatched: false, price: 10 })).toEqual({
      success: false,
      price: 0,
      error_message: 'Error: this delivery method is not available for this address.',
      warning_message: false,
    });
    expect(computeFixedRateShipment({ addressMatched: true, price: 10 })).toEqual({
      success: true,
      price: 10,
      error_message: false,
      warning_message: false,
    });
  });

  test('rule-based: a pricing error becomes an error dict', () => {
    const base = {
      addressMatched: true,
      companyCurrencyId: 1n,
      orderCurrencyId: 1n,
      convert: identityConvert,
    };
    expect(
      computeBaseOnRuleRateShipment({
        ...base,
        getPrice: () => {
          throw new Error('Not available for current order');
        },
      }).error_message,
    ).toBe('Not available for current order');
    expect(computeBaseOnRuleRateShipment({ ...base, getPrice: () => 10 }).price).toBe(10);
    expect(
      computeBaseOnRuleRateShipment({
        ...base,
        orderCurrencyId: 2n,
        convert: (amount) => amount * 2,
        getPrice: () => 10,
      }).price,
    ).toBe(20);
  });
});

describe('display computes (delivery_carrier.py:632-680)', () => {
  test('delivery cost: null without dumped prices, 0 for a missing entry, unchanged without currency', () => {
    expect(
      computeDeliveryCost({ carrierPricesDumped: false, carrierId: 1n, hasDeliveryCurrency: true }),
    ).toBeNull();
    const dumped = JSON.stringify({ '1': { display_price: 5.5 } });
    expect(
      computeDeliveryCost({
        carrierPricesDumped: dumped,
        carrierId: 1n,
        hasDeliveryCurrency: true,
      }),
    ).toBe(5.5);
    expect(
      computeDeliveryCost({
        carrierPricesDumped: dumped,
        carrierId: 2n,
        hasDeliveryCurrency: true,
      }),
    ).toBe(0);
    expect(
      computeDeliveryCost({
        carrierPricesDumped: dumped,
        carrierId: 1n,
        hasDeliveryCurrency: false,
      }),
    ).toBeUndefined();
  });

  test('display name appends the formatted price when the context has it', () => {
    const dumped = JSON.stringify({ '1': { display_price: 5.5 } });
    expect(
      computeCarrierDisplayName({
        displayName: 'Carrier',
        carrierId: 1n,
        carrierPricesDumped: dumped,
        formattedDisplayName: '1',
        hasDeliveryCurrency: true,
        formatPrice: (price) => `$${price.toFixed(2)}`,
      }),
    ).toBe('Carrier\t--$5.50--');
    expect(
      computeCarrierDisplayName({
        displayName: 'Carrier',
        carrierId: 1n,
        carrierPricesDumped: dumped,
        formattedDisplayName: false,
        hasDeliveryCurrency: true,
        formatPrice: String,
      }),
    ).toBe('Carrier');
  });
});
