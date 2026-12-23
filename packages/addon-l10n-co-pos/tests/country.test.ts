import { describe, expect, test } from 'bun:test';

import { isColombianCountry } from '@odoo/addon-l10n-co-pos';

// Source: l10n_co_pos/static/src/app/models/pos_order.js:5-7,
// static/src/app/services/pos.js:5-7 and receipt/pos_order_receipt.py:11
// (Odoo 20 @ 67611077d3ee).
describe('isColombianCountry', () => {
  test("is true only for the 'CO' code", () => {
    expect(isColombianCountry('CO')).toBe(true);
  });

  test('is false for another country, a lower-case code and an empty code', () => {
    expect(isColombianCountry('MX')).toBe(false);
    expect(isColombianCountry('co')).toBe(false);
    expect(isColombianCountry('')).toBe(false);
  });

  test('is false when the company has no country', () => {
    expect(isColombianCountry(null)).toBe(false);
    expect(isColombianCountry(undefined)).toBe(false);
  });
});
