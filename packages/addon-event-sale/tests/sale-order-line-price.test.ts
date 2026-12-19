import { describe, expect, test } from 'bun:test';

import {
  computeDisplayPrice,
  computeProductDisplayName,
  convertToSolCurrency,
  getSaleOrderLineMultilineDescriptionSale,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_sale/models/sale_order_line.py
// (pinned 67611077d3ee):
//   _get_product_display_name        :105-111
//   _get_sale_order_line_multiline_description_sale :113-124
//   _get_display_price               :126-135
// and sale's _convert_to_sol_currency
// (odoo-old/addons/sale/models/sale_order_line.py:2224-2244).
// Odoo cases: odoo-old/addons/event_sale/tests/test_event_sale.py
//   test_ticket_price_with_pricelist_and_tax, test_ticket_price_with_currency_conversion.

describe('computeProductDisplayName (:105-111)', () => {
  test('the ticket name wins when the line has a ticket', () => {
    expect(computeProductDisplayName({ eventTicketName: 'VIP', productDisplayName: 'Event' })).toBe(
      'VIP',
    );
    expect(computeProductDisplayName({ eventTicketName: '', productDisplayName: 'Event' })).toBe(
      '',
    );
    expect(computeProductDisplayName({ eventTicketName: null, productDisplayName: 'Event' })).toBe(
      'Event',
    );
  });
});

describe('getSaleOrderLineMultilineDescriptionSale (:113-124)', () => {
  const base = {
    hasEventTicket: true,
    ticketDescription: 'VIP\nConference',
    eventSlotDisplayName: 'Morning',
    variantDescription: '\nRed',
    fallbackDescription: 'Event',
  };

  test('a ticket line describes the ticket, the slot and the variants', () => {
    expect(getSaleOrderLineMultilineDescriptionSale(base)).toBe('VIP\nConference\nMorning\nRed');
    expect(getSaleOrderLineMultilineDescriptionSale({ ...base, eventSlotDisplayName: null })).toBe(
      'VIP\nConference\nRed',
    );
    expect(getSaleOrderLineMultilineDescriptionSale({ ...base, variantDescription: '' })).toBe(
      'VIP\nConference\nMorning',
    );
  });

  test('a line without ticket keeps the sale description', () => {
    expect(getSaleOrderLineMultilineDescriptionSale({ ...base, hasEventTicket: false })).toBe(
      'Event',
    );
  });
});

describe('convertToSolCurrency (sale_order_line.py:2224-2244)', () => {
  const convert = (amount: number, from: bigint, to: bigint): number =>
    from === 1n && to === 2n ? amount * 5 : amount;

  test('a different currency converts unrounded', () => {
    expect(
      convertToSolCurrency({
        amount: 1000,
        fromCurrencyId: 1n,
        toCurrencyId: 2n,
        companyId: 3n,
        dateOrder: '2026-01-31',
        convert: (amount, from, to) => convert(amount, from, to),
      }),
    ).toBe(5000);
  });

  test('the same or a missing currency keeps the amount', () => {
    const input = {
      amount: 1000,
      companyId: 3n,
      dateOrder: '2026-01-31',
      convert,
    };
    expect(convertToSolCurrency({ ...input, fromCurrencyId: 2n, toCurrencyId: 2n })).toBe(1000);
    expect(convertToSolCurrency({ ...input, fromCurrencyId: null, toCurrencyId: 2n })).toBe(1000);
    expect(convertToSolCurrency({ ...input, fromCurrencyId: 1n, toCurrencyId: null })).toBe(1000);
  });
});

describe('computeDisplayPrice (:126-135)', () => {
  const base = {
    hasEventTicket: true,
    hasEvent: true,
    showDiscount: false,
    ticketPriceReduce: 90,
    ticketPrice: 100,
    companyCurrencyId: 2n,
    convertToSolCurrency: (amount: number, currencyId: bigint) =>
      currencyId === 2n ? amount * 5 : amount,
    fallbackPrice: 7,
  };

  test('without a pricelist discount the reduced ticket price converts', () => {
    // test_ticket_price_with_currency_conversion: 1000 at rate 5 -> 5000.
    expect(computeDisplayPrice(base)).toBe(450);
    expect(computeDisplayPrice({ ...base, showDiscount: true })).toBe(500);
  });

  test('other lines keep the sale price', () => {
    expect(computeDisplayPrice({ ...base, hasEventTicket: false })).toBe(7);
    expect(computeDisplayPrice({ ...base, hasEvent: false })).toBe(7);
  });
});
