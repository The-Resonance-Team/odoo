import { describe, expect, test } from 'bun:test';

import { skShowTaxableSupplyDate, skTaxableSupplyDate } from '@odoo/addon-l10n-sk';

describe('account.move taxable supply date (l10n_sk account_move.py:9-18)', () => {
  test('a Slovak move without a date takes the invoice date', () => {
    expect(
      skTaxableSupplyDate({
        countryCode: 'SK',
        taxableSupplyDate: null,
        invoiceDate: '2026-01-15',
      }),
    ).toBe('2026-01-15');
  });

  test('an existing date is kept', () => {
    expect(
      skTaxableSupplyDate({
        countryCode: 'SK',
        taxableSupplyDate: '2026-01-31',
        invoiceDate: '2026-01-15',
      }),
    ).toBe('2026-01-31');
  });

  test('a non-Slovak move is unchanged', () => {
    expect(
      skTaxableSupplyDate({
        countryCode: 'CZ',
        taxableSupplyDate: null,
        invoiceDate: '2026-01-15',
      }),
    ).toBeNull();
    expect(
      skTaxableSupplyDate({
        countryCode: null,
        taxableSupplyDate: null,
        invoiceDate: '2026-01-15',
      }),
    ).toBeNull();
  });

  test('the field is shown exactly on Slovak moves', () => {
    expect(skShowTaxableSupplyDate('SK')).toBe(true);
    expect(skShowTaxableSupplyDate('CZ')).toBe(false);
    expect(skShowTaxableSupplyDate(null)).toBe(false);
  });
});
