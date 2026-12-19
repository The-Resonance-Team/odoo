import { describe, expect, test } from 'bun:test';

import type { TaxInput } from '@odoo/pkg-tax';

import {
  computeTaxIncluded,
  computeTicketSaleAvailable,
  computeTotalPriceIncl,
  computeTotalPriceReduceTaxInc,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_product/models/event_event_ticket.py
// (pinned 67611077d3ee)
//   _compute_sale_available           :16-21
//   _compute_total_price_reduce_taxinc :23-35
//   _compute_total_price_incl         :37-50
// event_product has no unit tests for these computes; the amounts below are
// derived from the Python expressions and from account.tax.compute_all's
// total_included (10% of 100 is 10).

const ROUND_PER_LINE = 'round_per_line' as const;

const percentTax = (id: number, amount: number, extra: Partial<TaxInput> = {}): TaxInput => ({
  id,
  sequence: 1,
  amount,
  amountType: 'percent',
  includeBaseAmount: false,
  ...extra,
});

describe('event.event.ticket _compute_sale_available (:16-21)', () => {
  const available = { isLaunched: true, isExpired: false, isSoldOut: false };

  test('an active product ticket gets the base compute', () => {
    expect(computeTicketSaleAvailable({ productActive: true, ...available })).toBe(true);
    expect(computeTicketSaleAvailable({ productActive: true, ...available, isExpired: true })).toBe(
      false,
    );
    expect(computeTicketSaleAvailable({ productActive: true, ...available, isSoldOut: true })).toBe(
      false,
    );
    expect(
      computeTicketSaleAvailable({ productActive: true, ...available, isLaunched: false }),
    ).toBe(false);
  });

  test('an inactive product ticket is never available', () => {
    expect(computeTicketSaleAvailable({ productActive: false, ...available })).toBe(false);
  });
});

describe('compute_all total_included through @odoo/pkg-tax', () => {
  test('a 10% tax on 100 gives 110', () => {
    expect(
      computeTaxIncluded({
        priceUnit: 100,
        taxes: [percentTax(1, 10)],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
      }),
    ).toBe(110);
  });

  test('without taxes the price is the total', () => {
    expect(
      computeTaxIncluded({
        priceUnit: 100,
        taxes: [],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
      }),
    ).toBe(100);
  });

  test('two independent taxes add on the same base', () => {
    expect(
      computeTaxIncluded({
        priceUnit: 100,
        taxes: [percentTax(1, 10), percentTax(2, 5)],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
      }),
    ).toBe(115);
  });

  test('a price-included tax keeps the given total', () => {
    expect(
      computeTaxIncluded({
        priceUnit: 110,
        taxes: [percentTax(1, 10, { priceIncludeOverride: 'tax_included' })],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
      }),
    ).toBe(110);
  });
});

describe('event.event.ticket _compute_total_price_reduce_taxinc (:23-35)', () => {
  test('taxes the reduced ticket price', () => {
    expect(
      computeTotalPriceReduceTaxInc({
        priceReduce: 90,
        taxes: [percentTax(1, 10)],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
        additionalProducts: [],
      }),
    ).toBe(99);
  });

  test('adds each additional product discounted then taxed', () => {
    // 50 list price, 20% discount -> 40, 10% tax -> 44; 99 + 44 = 143.
    expect(
      computeTotalPriceReduceTaxInc({
        priceReduce: 90,
        taxes: [percentTax(1, 10)],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
        additionalProducts: [
          {
            lstPrice: 50,
            contextualDiscount: 0.2,
            taxes: [percentTax(1, 10)],
            currencyRounding: 0.01,
          },
        ],
      }),
    ).toBe(143);
  });

  test('a line without taxes contributes its price', () => {
    expect(
      computeTotalPriceReduceTaxInc({
        priceReduce: 90,
        taxes: [],
        currencyRounding: 0.01,
        roundingMethod: ROUND_PER_LINE,
        additionalProducts: [
          { lstPrice: 50, contextualDiscount: 0.2, taxes: [], currencyRounding: 0.01 },
        ],
      }),
    ).toBe(130);
  });
});

describe('event.event.ticket _compute_total_price_incl (:37-50)', () => {
  const base = {
    taxes: [percentTax(1, 10)],
    currencyRounding: 0.01,
    roundingMethod: ROUND_PER_LINE,
    additionalProducts: [],
  };

  test('taxes the ticket price when the product and the price are set', () => {
    expect(computeTotalPriceIncl({ ...base, hasProduct: true, price: 100 })).toBe(110);
  });

  test('a falsy price or no product leaves the ticket part at zero', () => {
    expect(computeTotalPriceIncl({ ...base, hasProduct: true, price: 0 })).toBe(0);
    expect(computeTotalPriceIncl({ ...base, hasProduct: false, price: 100 })).toBe(0);
  });

  test('adds the tax-included list price of every additional product', () => {
    expect(
      computeTotalPriceIncl({
        ...base,
        hasProduct: true,
        price: 100,
        additionalProducts: [{ lstPrice: 50, taxes: [percentTax(1, 10)], currencyRounding: 0.01 }],
      }),
    ).toBe(165);
  });

  test('additional products alone are still totaled', () => {
    expect(
      computeTotalPriceIncl({
        ...base,
        hasProduct: false,
        price: 100,
        additionalProducts: [{ lstPrice: 50, taxes: [percentTax(1, 10)], currencyRounding: 0.01 }],
      }),
    ).toBe(55);
  });
});
