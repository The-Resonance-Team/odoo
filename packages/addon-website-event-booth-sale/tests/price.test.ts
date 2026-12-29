import { describe, expect, test } from 'bun:test';

import {
  formatBoothTotalPrice,
  isBoothTotalPriceHidden,
  parseBoothCategoryPrice,
  selectedBoothCategoryPrice,
} from '../price';

// Odoo 20 source:
// odoo-old/addons/website_event_booth_sale/static/src/interactions/booth_registration.js
// (pinned 67611077d3ee)
//   start             :8-11
//   onBoothTypeChange :12-15
//   onBoothChange     :16-22
//   updatePrice       :23-28
// Odoo test: the pricelist tour
// (static/tests/tours/website_event_booth_sale_pricelists.js) checks the
// selected total of one 99 booth with priceSelected: "99".

describe('selectedBoothCategoryPrice (start :8-11)', () => {
  test('the selected category dataset price', () => {
    expect(selectedBoothCategoryPrice({ price: '99' })).toBe('99');
  });

  test('no category or no dataset price is undefined', () => {
    expect(selectedBoothCategoryPrice(undefined)).toBeUndefined();
    expect(selectedBoothCategoryPrice({})).toBeUndefined();
  });
});

describe('parseBoothCategoryPrice (onBoothTypeChange :12-15)', () => {
  test('parses the dataset price like parseFloat', () => {
    expect(parseBoothCategoryPrice('99')).toBe(99);
    expect(parseBoothCategoryPrice('99.50')).toBe(99.5);
    expect(parseBoothCategoryPrice('10 EUR')).toBe(10);
  });

  test('a missing or non-numeric price is NaN', () => {
    expect(parseBoothCategoryPrice('')).toBeNaN();
    expect(parseBoothCategoryPrice(undefined)).toBeNaN();
    expect(parseBoothCategoryPrice('free')).toBeNaN();
  });
});

describe('isBoothTotalPriceHidden (onBoothChange :16-22)', () => {
  test('a booth and a price show the total', () => {
    expect(isBoothTotalPriceHidden(1, 99)).toBe(false);
    expect(isBoothTotalPriceHidden(2, '99')).toBe(false);
  });

  test('no booth hides the total', () => {
    expect(isBoothTotalPriceHidden(0, 99)).toBe(true);
  });

  test('no price hides the total', () => {
    expect(isBoothTotalPriceHidden(1, 0)).toBe(true);
    expect(isBoothTotalPriceHidden(1, undefined)).toBe(true);
    expect(isBoothTotalPriceHidden(1, Number.NaN)).toBe(true);
  });

  test('the raw "0" string is truthy, like JavaScript', () => {
    expect(isBoothTotalPriceHidden(1, '0')).toBe(false);
  });
});

describe('formatBoothTotalPrice (updatePrice :23-28)', () => {
  test('multiplies the booth count by the category price', () => {
    expect(formatBoothTotalPrice(1, 99)).toBe('99');
    expect(formatBoothTotalPrice(2, 100)).toBe('200');
    expect(formatBoothTotalPrice(0, 99)).toBe('0');
  });

  test('keeps JavaScript number stringification, no currency rounding', () => {
    expect(formatBoothTotalPrice(2.5, 10)).toBe('25');
    expect(formatBoothTotalPrice(2, 0.5)).toBe('1');
    expect(formatBoothTotalPrice(3, 0.1)).toBe('0.30000000000000004');
  });

  test('a string price is coerced like the JavaScript multiplication', () => {
    expect(formatBoothTotalPrice(1, '99')).toBe('99');
  });

  test('a missing price writes NaN, as Odoo would', () => {
    expect(formatBoothTotalPrice(1, undefined)).toBe('NaN');
  });
});
