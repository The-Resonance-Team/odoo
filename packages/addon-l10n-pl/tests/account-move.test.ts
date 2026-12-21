import { describe, expect, test } from 'bun:test';

import {
  accountingDateSource,
  defaultCurrencyRateDate,
  invoiceCurrencyRateDate,
  preferTaxableSupplyDate,
  showTaxableSupplyDate,
  taxableSupplyDatePlaceholder,
  type PlShowTaxableSupplyDateInput,
} from '@odoo/addon-l10n-pl';

const flags = (overrides: Partial<PlShowTaxableSupplyDateInput>): PlShowTaxableSupplyDateInput => ({
  countryCode: 'PL',
  moveType: 'out_invoice',
  state: 'draft',
  taxableSupplyDate: null,
  baseShowTaxableSupplyDate: false,
  ...overrides,
});

describe('account.move taxable supply date decisions (l10n_pl models/account_move.py)', () => {
  // Odoo filters `country_code == 'PL' and move_type != 'entry' and
  // (state == 'draft' or taxable_supply_date)` after super() computed its value.
  test.each([
    { label: 'PL draft invoice', input: flags({}), expected: true },
    { label: 'PL posted invoice without date', input: flags({ state: 'posted' }), expected: false },
    {
      label: 'PL posted invoice with date',
      input: flags({ state: 'posted', taxableSupplyDate: '2025-03-20' }),
      expected: true,
    },
    { label: 'PL draft entry', input: flags({ moveType: 'entry' }), expected: false },
    { label: 'non-PL draft invoice', input: flags({ countryCode: 'DE' }), expected: false },
    {
      label: 'non-PL keeps a base true',
      input: flags({ countryCode: 'DE', baseShowTaxableSupplyDate: true }),
      expected: true,
    },
    {
      label: 'PL keeps a base true on an entry',
      input: flags({ moveType: 'entry', baseShowTaxableSupplyDate: true }),
      expected: true,
    },
  ])('$label', ({ input, expected }) => {
    expect(showTaxableSupplyDate(input)).toBe(expected);
  });

  test('the placeholder is "Invoice Date" only for PL', () => {
    expect(taxableSupplyDatePlaceholder('PL', '')).toBe('Invoice Date');
    expect(taxableSupplyDatePlaceholder('DE', '')).toBe('');
    expect(taxableSupplyDatePlaceholder(null, 'Custom')).toBe('Custom');
  });

  test('the taxable supply date wins as date source only when set on a PL move', () => {
    expect(preferTaxableSupplyDate('PL', '2025-03-20', '2025-05-05')).toBe('2025-03-20');
    expect(preferTaxableSupplyDate('PL', null, '2025-05-05')).toBe('2025-05-05');
    expect(preferTaxableSupplyDate('DE', '2025-03-20', '2025-05-05')).toBe('2025-05-05');
    expect(preferTaxableSupplyDate('PL', '2025-03-20', null)).toBe('2025-03-20');
  });

  test('all three source overrides share the same preference', () => {
    expect(accountingDateSource('PL', '2025-03-20', '2025-05-05')).toBe('2025-03-20');
    expect(invoiceCurrencyRateDate('PL', '2025-03-20', '2025-05-05')).toBe('2025-03-20');
    expect(defaultCurrencyRateDate('PL', '2025-03-20', '2025-05-05')).toBe('2025-03-20');
    expect(accountingDateSource('PL', null, '2025-05-05')).toBe('2025-05-05');
    expect(invoiceCurrencyRateDate('FR', '2025-03-20', '2025-05-05')).toBe('2025-05-05');
    expect(defaultCurrencyRateDate('PL', null, null)).toBeNull();
  });
});
