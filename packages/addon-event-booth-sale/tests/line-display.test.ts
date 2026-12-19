// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/sale_order_line.py:91-106
// Odoo tests: test_event_booth_sale.py test_event_booth_prices_with_sale_order
// (two 20.0 booths give 40.0 untaxed, two 100.0 booths give 200.0).
import { describe, expect, test } from 'bun:test';

import { computeBoothDisplayPrice, getSaleOrderLineMultilineDescriptionSale } from '../index';

describe('sale line multiline description (sale_order_line.py:91-94)', () => {
  test('pending booths describe the event and the booths', () => {
    expect(
      getSaleOrderLineMultilineDescriptionSale({
        eventDisplayName: 'TestEvent',
        pendingBoothNames: ['Test Booth 1', 'Test Booth 2'],
        fallbackDescription: 'Mighty Booth Description',
      }),
    ).toBe('TestEvent : \n- Test Booth 1\n- Test Booth 2');
  });

  test('without pending booths the sale description is kept', () => {
    expect(
      getSaleOrderLineMultilineDescriptionSale({
        eventDisplayName: 'TestEvent',
        pendingBoothNames: [],
        fallbackDescription: 'Mighty Booth Description',
      }),
    ).toBe('Mighty Booth Description');
  });

  test('an empty event interpolates Odoo False', () => {
    expect(
      getSaleOrderLineMultilineDescriptionSale({
        eventDisplayName: null,
        pendingBoothNames: ['Test Booth 1'],
        fallbackDescription: 'Mighty Booth Description',
      }),
    ).toBe('False : \n- Test Booth 1');
  });
});

const booth = (price: number, categoryPriceReduce: number) => ({ price, categoryPriceReduce });
const identityConversion = (amount: number, _currencyId: bigint): number => amount;

describe('sale line display price (sale_order_line.py:96-106)', () => {
  test('without pending booths or without an event the sale price is kept', () => {
    const base = {
      pendingBooths: [booth(20, 20)],
      hasEvent: true,
      showDiscount: false,
      companyCurrencyId: 1n,
      convertToSolCurrency: identityConversion,
      fallbackPrice: 99,
    };
    expect(computeBoothDisplayPrice({ ...base, pendingBooths: [] })).toBe(99);
    expect(computeBoothDisplayPrice({ ...base, hasEvent: false })).toBe(99);
  });

  test('the booths reduced price is summed, the Odoo 40.0 case', () => {
    expect(
      computeBoothDisplayPrice({
        pendingBooths: [booth(20, 20), booth(20, 20)],
        hasEvent: true,
        showDiscount: false,
        companyCurrencyId: 1n,
        convertToSolCurrency: identityConversion,
        fallbackPrice: 0,
      }),
    ).toBe(40);
  });

  test('the booths plain price is summed when the pricelist shows a discount', () => {
    // The 10% pricelist: the display price is 200, the pricelist engine then
    // makes the 180.0 untaxed amount of the Odoo test.
    expect(
      computeBoothDisplayPrice({
        pendingBooths: [booth(100, 90), booth(100, 90)],
        hasEvent: true,
        showDiscount: true,
        companyCurrencyId: 1n,
        convertToSolCurrency: identityConversion,
        fallbackPrice: 0,
      }),
    ).toBe(200);
    expect(
      computeBoothDisplayPrice({
        pendingBooths: [booth(100, 90), booth(100, 90)],
        hasEvent: true,
        showDiscount: false,
        companyCurrencyId: 1n,
        convertToSolCurrency: identityConversion,
        fallbackPrice: 0,
      }),
    ).toBe(180);
  });

  test('the total is converted from the company currency to the order currency', () => {
    const seen: [number, bigint][] = [];
    const price = computeBoothDisplayPrice({
      pendingBooths: [booth(20, 20)],
      hasEvent: true,
      showDiscount: false,
      companyCurrencyId: 2n,
      convertToSolCurrency: (amount, currencyId) => {
        seen.push([amount, currencyId]);
        return amount * 2;
      },
      fallbackPrice: 0,
    });
    expect(seen).toEqual([[20, 2n]]);
    expect(price).toBe(40);
  });
});
