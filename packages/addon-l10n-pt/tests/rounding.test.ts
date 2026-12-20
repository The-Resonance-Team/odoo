import { describe, expect, test } from 'bun:test';

import { ptTaxRoundingMode } from '@odoo/addon-l10n-pt';

// l10n_pt/models/account_tax.py:8-21 forces mode 'included' on both rounding
// entry points when company.account_fiscal_country_id.code == 'PT'. The
// certified invoice totals that depend on it are in
// l10n_pt/tests/test_taxes_tax_totals_summary.py (e.g. one 23% line of
// 12.12 x 12.12 rounds to base 146.89, tax 33.79, total 180.68).
describe('ptTaxRoundingMode', () => {
  test('forces included rounding for a PT fiscal country', () => {
    expect(ptTaxRoundingMode('PT')).toBe('included');
    expect(ptTaxRoundingMode('PT', 'mixed')).toBe('included');
    expect(ptTaxRoundingMode('PT', 'excluded')).toBe('included');
  });

  test('keeps the caller mode for another country', () => {
    expect(ptTaxRoundingMode('ES')).toBe('mixed');
    expect(ptTaxRoundingMode('ES', 'excluded')).toBe('excluded');
    expect(ptTaxRoundingMode('ES', 'included')).toBe('included');
  });

  test('an unset or differently-cased country keeps the caller mode', () => {
    expect(ptTaxRoundingMode(null)).toBe('mixed');
    expect(ptTaxRoundingMode(undefined)).toBe('mixed');
    // Odoo compares the code with the exact string 'PT'.
    expect(ptTaxRoundingMode('pt')).toBe('mixed');
    expect(ptTaxRoundingMode('Pt', 'excluded')).toBe('excluded');
  });
});
