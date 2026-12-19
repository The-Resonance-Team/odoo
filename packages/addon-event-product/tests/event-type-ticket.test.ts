import { describe, expect, test } from 'bun:test';

import {
  computeTicketDescription,
  computeTicketPrice,
  computeTicketPriceReduce,
  computeTicketTotalPrice,
  getEventTicketFieldsWhitelist,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_product/models/event_type_ticket.py
// (pinned 67611077d3ee)
//   _compute_price                    :41-47
//   _compute_total_price              :49-52
//   _compute_description              :54-61
//   _compute_price_reduce             :68-78
//   _get_event_ticket_fields_whitelist :101-104
// event_product has no unit tests for these computes; each case is derived
// from the source's Python branches.

describe('event.type.ticket _compute_price (:41-47)', () => {
  test('a product with a non-zero list price overwrites the price', () => {
    expect(computeTicketPrice({ hasProduct: true, productLstPrice: 10, price: 3 })).toBe(10);
  });

  test('a zero list price keeps a set price and initializes a falsy one', () => {
    expect(computeTicketPrice({ hasProduct: true, productLstPrice: 0, price: 3 })).toBe(3);
    expect(computeTicketPrice({ hasProduct: true, productLstPrice: 0, price: 0 })).toBe(0);
  });

  test('without a product only a falsy price is initialized', () => {
    expect(computeTicketPrice({ hasProduct: false, productLstPrice: 0, price: 5 })).toBe(5);
    expect(computeTicketPrice({ hasProduct: false, productLstPrice: 0, price: 0 })).toBe(0);
  });

  test('a negative list price is truthy like Python', () => {
    expect(computeTicketPrice({ hasProduct: true, productLstPrice: -5, price: 3 })).toBe(-5);
  });

  test('NaN is truthy like Python, unlike JavaScript Boolean', () => {
    expect(computeTicketPrice({ hasProduct: true, productLstPrice: Number.NaN, price: 3 })).toBe(
      Number.NaN,
    );
  });
});

describe('event.type.ticket _compute_total_price (:49-52)', () => {
  test('sums the additional product list prices', () => {
    expect(computeTicketTotalPrice({ price: 10, additionalProductLstPrices: [2.5, 1.5] })).toBe(14);
  });

  test('without additional products the total is the ticket price', () => {
    expect(computeTicketTotalPrice({ price: 10, additionalProductLstPrices: [] })).toBe(10);
    expect(computeTicketTotalPrice({ price: 0, additionalProductLstPrices: [1.25] })).toBe(1.25);
  });
});

describe('event.type.ticket _compute_description (:54-61)', () => {
  test('the product sale description wins', () => {
    expect(
      computeTicketDescription({
        hasProduct: true,
        productDescriptionSale: 'Mighty Description',
        description: 'old',
      }),
    ).toBe('Mighty Description');
  });

  test('an existing description is kept when the product has none', () => {
    expect(
      computeTicketDescription({
        hasProduct: true,
        productDescriptionSale: null,
        description: 'kept',
      }),
    ).toBe('kept');
  });

  test('a falsy description is initialized to False (null)', () => {
    expect(
      computeTicketDescription({
        hasProduct: true,
        productDescriptionSale: null,
        description: null,
      }),
    ).toBeNull();
    expect(
      computeTicketDescription({ hasProduct: true, productDescriptionSale: null, description: '' }),
    ).toBeNull();
  });

  test('without a product the description is only initialized', () => {
    expect(
      computeTicketDescription({
        hasProduct: false,
        productDescriptionSale: 'ignored',
        description: 'kept',
      }),
    ).toBe('kept');
  });
});

describe('event.type.ticket _compute_price_reduce (:68-78)', () => {
  test('applies the contextual discount to the ticket price', () => {
    expect(
      computeTicketPriceReduce({ price: 100, contextualDiscount: 0.1, additionalProducts: [] }),
    ).toEqual({ priceReduce: 90, totalPriceReduce: 90 });
  });

  test('sums the discounted list price of every additional product', () => {
    expect(
      computeTicketPriceReduce({
        price: 100,
        contextualDiscount: 0.1,
        additionalProducts: [{ contextualDiscount: 0.2, lstPrice: 50 }],
      }),
    ).toEqual({ priceReduce: 90, totalPriceReduce: 130 });
  });

  test('a zero discount leaves the prices unchanged', () => {
    expect(
      computeTicketPriceReduce({
        price: 10,
        contextualDiscount: 0,
        additionalProducts: [{ contextualDiscount: 0, lstPrice: 2.5 }],
      }),
    ).toEqual({ priceReduce: 10, totalPriceReduce: 12.5 });
  });
});

describe('event.type.ticket _get_event_ticket_fields_whitelist (:101-104)', () => {
  test('adds the sale fields to the base whitelist', () => {
    expect(getEventTicketFieldsWhitelist()).toEqual([
      'sequence',
      'name',
      'description',
      'seats_max',
      'product_id',
      'price',
    ]);
  });
});
