import { describe, expect, test } from 'bun:test';

import {
  accountingDateSource,
  defaultCurrencyRateDate,
  invoiceCurrencyRateDate,
  showTaxableSupplyDate,
  taxableSupplyDatePlaceholder,
} from '../index';

describe('showTaxableSupplyDate', () => {
  // l10n_si/models/account_move.py:11-15.
  const base = {
    countryCode: 'SI',
    moveType: 'out_invoice',
    state: 'draft',
    taxableSupplyDate: null,
  };

  test('is true for a draft SI non-entry move', () => {
    expect(showTaxableSupplyDate(base)).toBe(true);
  });

  test('is true for a posted SI move already carrying a taxable supply date', () => {
    expect(
      showTaxableSupplyDate({ ...base, state: 'posted', taxableSupplyDate: '2025-03-20' }),
    ).toBe(true);
  });

  test('is false for a posted SI move without one', () => {
    expect(showTaxableSupplyDate({ ...base, state: 'posted' })).toBe(false);
  });

  test('is false for an SI entry', () => {
    expect(showTaxableSupplyDate({ ...base, moveType: 'entry' })).toBe(false);
  });

  test('is false outside Slovenia', () => {
    expect(showTaxableSupplyDate({ ...base, countryCode: 'VN' })).toBe(false);
    expect(showTaxableSupplyDate({ ...base, countryCode: null })).toBe(false);
  });
});

describe('taxableSupplyDatePlaceholder', () => {
  test('is Invoice Date for Slovenia and empty elsewhere', () => {
    expect(taxableSupplyDatePlaceholder('SI')).toBe('Invoice Date');
    expect(taxableSupplyDatePlaceholder('VN')).toBe('');
    expect(taxableSupplyDatePlaceholder(null)).toBe('');
  });
});

describe('accountingDateSource', () => {
  // l10n_si/models/account_move.py:23-24 over account/models/account_move.py:901-903.
  const base = {
    countryCode: 'SI',
    taxableSupplyDate: '2025-03-20',
    invoiceDate: '2025-05-05',
    date: '2025-05-05',
  };

  test('prefers the taxable supply date for SI moves', () => {
    expect(accountingDateSource(base)).toBe('2025-03-20');
  });

  test('falls back to invoice_date or date', () => {
    expect(accountingDateSource({ ...base, taxableSupplyDate: null })).toBe('2025-05-05');
    expect(accountingDateSource({ ...base, taxableSupplyDate: null, invoiceDate: null })).toBe(
      '2025-05-05',
    );
    expect(
      accountingDateSource({ ...base, taxableSupplyDate: null, invoiceDate: null, date: null }),
    ).toBeNull();
  });

  test('ignores the taxable supply date outside Slovenia', () => {
    expect(accountingDateSource({ ...base, countryCode: 'VN' })).toBe('2025-05-05');
  });
});

describe('invoiceCurrencyRateDate', () => {
  // l10n_si/models/account_move.py:26-27 over account/models/account_move.py:1164-1166.
  test('prefers the taxable supply date for SI moves', () => {
    expect(
      invoiceCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: '2025-03-20',
        invoiceDate: '2025-05-05',
        today: '2025-06-23',
      }),
    ).toBe('2025-03-20');
  });

  test('falls back to invoice_date or today', () => {
    expect(
      invoiceCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: null,
        invoiceDate: '2025-05-05',
        today: '2025-06-23',
      }),
    ).toBe('2025-05-05');
    expect(
      invoiceCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: null,
        invoiceDate: null,
        today: '2025-06-23',
      }),
    ).toBe('2025-06-23');
  });
});

describe('defaultCurrencyRateDate', () => {
  // l10n_si/models/account_move.py:29-30 over account/models/account_move.py:1168-1170.
  test('prefers the taxable supply date for SI moves', () => {
    expect(
      defaultCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: '2025-03-20',
        invoiceDate: '2025-05-05',
        createDate: '2025-05-01',
      }),
    ).toBe('2025-03-20');
  });

  test('falls back to invoice_date or create_date.date()', () => {
    expect(
      defaultCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: null,
        invoiceDate: '2025-05-05',
        createDate: '2025-05-01',
      }),
    ).toBe('2025-05-05');
    expect(
      defaultCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: null,
        invoiceDate: null,
        createDate: '2025-05-01',
      }),
    ).toBe('2025-05-01');
    expect(
      defaultCurrencyRateDate({
        countryCode: 'SI',
        taxableSupplyDate: null,
        invoiceDate: null,
        createDate: null,
      }),
    ).toBeNull();
  });
});
