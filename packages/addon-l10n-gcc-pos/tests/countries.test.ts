import { describe, expect, test } from 'bun:test';

import { GCC_COUNTRY_CODES, isGccCountry } from '@odoo/addon-l10n-gcc-pos';

/**
 * Expected values transcribed from
 * l10n_gcc_pos/static/src/app/models/pos_order.js:6 and
 * l10n_gcc_pos/receipt/pos_order_receipt.py:11.
 */
describe('GCC country predicate', () => {
  test('lists the six countries Odoo hardcodes', () => {
    expect(GCC_COUNTRY_CODES).toEqual(['SA', 'AE', 'BH', 'OM', 'QA', 'KW']);
  });

  test('accepts every hardcoded country', () => {
    for (const code of GCC_COUNTRY_CODES) {
      expect(isGccCountry(code)).toBe(true);
    }
  });

  test('rejects other countries, the empty string and other casing', () => {
    for (const code of ['JO', 'EG', 'US', 'MA', '', 'sa', 'Ae', ' SA']) {
      expect(isGccCountry(code)).toBe(false);
    }
  });

  test('rejects a missing country like an empty recordset', () => {
    expect(isGccCountry(null)).toBe(false);
    expect(isGccCountry(undefined)).toBe(false);
  });
});
