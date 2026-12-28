import { describe, expect, test } from 'bun:test';

import { getProductTypesAllowZeroPrice } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth_sale/models/product_template.py:8-11.

describe('getProductTypesAllowZeroPrice (product_template.py:8-11)', () => {
  test('appends event_booth to the super types', () => {
    expect(getProductTypesAllowZeroPrice(['consu', 'service'])).toEqual([
      'consu',
      'service',
      'event_booth',
    ]);
  });

  test('always appends, even when already present', () => {
    // Odoo concatenates the list; it does not deduplicate.
    expect(getProductTypesAllowZeroPrice(['event_booth'])).toEqual(['event_booth', 'event_booth']);
    expect(getProductTypesAllowZeroPrice([])).toEqual(['event_booth']);
  });
});
