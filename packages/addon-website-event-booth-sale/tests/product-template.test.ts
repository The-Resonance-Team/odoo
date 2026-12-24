import { describe, expect, test } from 'bun:test';

import { getProductTypesAllowZeroPrice } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth_sale/models/product_template.py
// (pinned 67611077d3ee)
//   _get_product_types_allow_zero_price :11-12
// Odoo test: none.

describe('getProductTypesAllowZeroPrice (:11-12)', () => {
  test('appends event_booth after the parent addons types', () => {
    expect(getProductTypesAllowZeroPrice(['consu', 'service'])).toEqual([
      'consu',
      'service',
      'event_booth',
    ]);
  });

  test('does not mutate the parent list', () => {
    const base = ['consu'];
    getProductTypesAllowZeroPrice(base);
    expect(base).toEqual(['consu']);
  });

  test('appends unconditionally, duplicate included', () => {
    expect(getProductTypesAllowZeroPrice(['event_booth'])).toEqual(['event_booth', 'event_booth']);
  });

  test('an empty parent list still allows event_booth', () => {
    expect(getProductTypesAllowZeroPrice([])).toEqual(['event_booth']);
  });
});
