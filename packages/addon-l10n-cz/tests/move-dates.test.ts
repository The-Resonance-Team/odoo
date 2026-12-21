import { describe, expect, test } from 'bun:test';

import {
  czAccountingDateSource,
  czDefaultCurrencyRateDate,
  czInvoiceCurrencyRateDate,
  czShowTaxableSupplyDate,
  czTaxableSupplyDate,
} from '@odoo/addon-l10n-cz';

// Ported from odoo-old/addons/l10n_cz/tests/test_moves.py and
// models/account_move.py (Odoo 20 @ 67611077d3ee).
describe('CZ taxable supply date', () => {
  test('a Czech move without one gets the context today', () => {
    expect(
      czTaxableSupplyDate({ countryCode: 'CZ', taxableSupplyDate: null, today: '2026-06-02' }),
    ).toBe('2026-06-02');
  });

  test('an existing date is kept', () => {
    expect(
      czTaxableSupplyDate({
        countryCode: 'CZ',
        taxableSupplyDate: '2024-03-31',
        today: '2026-06-02',
      }),
    ).toBe('2024-03-31');
  });

  test('a non-Czech move is untouched (the base compute is a no-op)', () => {
    expect(
      czTaxableSupplyDate({ countryCode: 'DE', taxableSupplyDate: null, today: '2026-06-02' }),
    ).toBeNull();
  });

  test('a bank statement move never copies the statement date', () => {
    // test_cz_bank_rec_no_taxable_supply_date: the statement line date is
    // 2024-12-31; the CZ compute writes today, not that date.
    const statementDate = '2024-12-31';
    const today = '2026-06-02';
    const value = czTaxableSupplyDate({ countryCode: 'CZ', taxableSupplyDate: null, today });
    expect(value).not.toBe(statementDate);
    expect(value).toBe(today);
  });
});

describe('CZ show taxable supply date', () => {
  test('true for Czech moves that are not entries', () => {
    expect(czShowTaxableSupplyDate({ countryCode: 'CZ', moveType: 'out_invoice' })).toBe(true);
    expect(czShowTaxableSupplyDate({ countryCode: 'CZ', moveType: 'in_invoice' })).toBe(true);
  });

  test('false for entries and non-Czech moves', () => {
    expect(czShowTaxableSupplyDate({ countryCode: 'CZ', moveType: 'entry' })).toBe(false);
    expect(czShowTaxableSupplyDate({ countryCode: 'DE', moveType: 'out_invoice' })).toBe(false);
  });
});

describe('CZ date sources', () => {
  const base = {
    countryCode: 'CZ',
    taxableSupplyDate: '2024-03-31',
    invoiceDate: '2024-07-10',
    date: '2024-07-10',
    createDate: '2024-07-01',
    today: '2026-06-02',
  };

  test('the taxable supply date wins on a Czech move', () => {
    // test_cz_out_invoice_onchange_accounting_date: date and currency rate
    // follow taxable_supply_date, not invoice_date.
    expect(czAccountingDateSource(base)).toBe('2024-03-31');
    expect(czInvoiceCurrencyRateDate(base)).toBe('2024-03-31');
    expect(czDefaultCurrencyRateDate(base)).toBe('2024-03-31');
  });

  test('without it the base fallbacks apply', () => {
    const noTaxable = { ...base, taxableSupplyDate: null };
    expect(czAccountingDateSource(noTaxable)).toBe('2024-07-10');
    expect(czInvoiceCurrencyRateDate(noTaxable)).toBe('2024-07-10');
    expect(czDefaultCurrencyRateDate(noTaxable)).toBe('2024-07-10');
    expect(czInvoiceCurrencyRateDate({ ...noTaxable, invoiceDate: null })).toBe('2026-06-02');
    expect(czDefaultCurrencyRateDate({ ...noTaxable, invoiceDate: null })).toBe('2024-07-01');
  });

  test('a non-Czech move ignores the taxable supply date', () => {
    const foreign = { ...base, countryCode: 'AT' };
    expect(czAccountingDateSource(foreign)).toBe('2024-07-10');
    expect(czInvoiceCurrencyRateDate(foreign)).toBe('2024-07-10');
    expect(czDefaultCurrencyRateDate(foreign)).toBe('2024-07-10');
  });

  test('accounting date falls back to the move date, not today', () => {
    expect(
      czAccountingDateSource({
        countryCode: 'CZ',
        taxableSupplyDate: null,
        invoiceDate: null,
        date: '2024-08-01',
      }),
    ).toBe('2024-08-01');
  });
});
