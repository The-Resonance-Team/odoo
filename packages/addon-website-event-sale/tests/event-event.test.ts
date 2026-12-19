import { describe, expect, test } from 'bun:test';

import { buildOfferJsonldVals } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/event_event.py:9-23.

const offer = { '@type': 'Offer', availability: 'InStock', price: 1 };

describe('buildOfferJsonldVals (event_event.py:9-23)', () => {
  test('tax excluded uses total_price_reduce', () => {
    // event_event.py:12-13.
    expect(
      buildOfferJsonldVals({
        offer,
        taxDisplay: 'tax_excluded',
        ticketTotalPriceReduce: 90,
        ticketTotalPriceReduceTaxinc: 108,
        convertPrice: (price) => price * 2,
        websiteCurrencyName: 'EX',
      }),
    ).toEqual({ '@type': 'Offer', availability: 'InStock', price: 180, priceCurrency: 'EX' });
  });

  test('tax included uses total_price_reduce_taxinc', () => {
    // event_event.py:14-15: every other tax display takes the tax-included price.
    expect(
      buildOfferJsonldVals({
        offer,
        taxDisplay: 'tax_included',
        ticketTotalPriceReduce: 90,
        ticketTotalPriceReduceTaxinc: 108,
        convertPrice: (price) => price * 2,
        websiteCurrencyName: 'EX',
      }),
    ).toEqual({ '@type': 'Offer', availability: 'InStock', price: 216, priceCurrency: 'EX' });
  });

  test('overwrites the super price and currency only', () => {
    // event_event.py:19-22: offer.update(...) keeps every other key.
    const result = buildOfferJsonldVals({
      offer,
      taxDisplay: 'tax_included',
      ticketTotalPriceReduce: 10,
      ticketTotalPriceReduceTaxinc: 12,
      convertPrice: (price) => price,
      websiteCurrencyName: 'USD',
    });
    expect(result).toEqual({
      '@type': 'Offer',
      availability: 'InStock',
      price: 12,
      priceCurrency: 'USD',
    });
    expect(offer.price).toBe(1);
  });
});
