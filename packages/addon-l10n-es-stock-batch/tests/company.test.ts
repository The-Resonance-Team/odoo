import { describe, expect, test } from 'bun:test';

import { computeCountryCode } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py
// (pinned 67611077d3ee), line 10. l10n_es_stock_batch ships no Odoo tests, so
// the cases derive from the related field chain.

describe('computeCountryCode (country_code, :10)', () => {
  test("the company's fiscal country code is returned", () => {
    expect(computeCountryCode({ accountFiscalCountry: { code: 'ES' } })).toBe('ES');
    expect(computeCountryCode({ accountFiscalCountry: { code: 'VN' } })).toBe('VN');
  });

  test('an unset company, country or code is null (Odoo False)', () => {
    expect(computeCountryCode(null)).toBeNull();
    expect(computeCountryCode({ accountFiscalCountry: null })).toBeNull();
    expect(computeCountryCode({ accountFiscalCountry: { code: null } })).toBeNull();
  });
});
