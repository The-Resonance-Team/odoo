import { describe, expect, test } from 'bun:test';

import {
  mkAccountingDateSource,
  mkDefaultCurrencyRateDate,
  mkInvoiceCurrencyRateDate,
  mkShowTaxableSupplyDate,
  mkTaxableSupplyDatePlaceholder,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_mk/models/account_move.py:8-27.
// The base behavior it extends is odoo-old/addons/account/models/account_move.py
// :338 (country_code), :901-903, :1145-1151 and :1164-1170.

describe('mkShowTaxableSupplyDate (_compute_show_taxable_supply_date)', () => {
  test('a draft MK non-entry move shows the field without a taxable supply date', () => {
    expect(
      mkShowTaxableSupplyDate({
        countryCode: 'MK',
        moveType: 'out_invoice',
        state: 'draft',
        taxableSupplyDate: null,
      }),
    ).toBe(true);
  });

  test('a posted MK move shows it only when the taxable supply date is set', () => {
    expect(
      mkShowTaxableSupplyDate({
        countryCode: 'MK',
        moveType: 'out_invoice',
        state: 'posted',
        taxableSupplyDate: '2025-03-20',
      }),
    ).toBe(true);
    expect(
      mkShowTaxableSupplyDate({
        countryCode: 'MK',
        moveType: 'out_invoice',
        state: 'posted',
        taxableSupplyDate: null,
      }),
    ).toBe(false);
  });

  test('entries never show it, even draft ones with a taxable supply date', () => {
    for (const state of ['draft', 'posted']) {
      expect(
        mkShowTaxableSupplyDate({
          countryCode: 'MK',
          moveType: 'entry',
          state,
          taxableSupplyDate: '2025-03-20',
        }),
      ).toBe(false);
    }
  });

  test('another fiscal country or none never shows it', () => {
    for (const countryCode of ['DE', 'VN', null]) {
      expect(
        mkShowTaxableSupplyDate({
          countryCode,
          moveType: 'out_invoice',
          state: 'draft',
          taxableSupplyDate: '2025-03-20',
        }),
      ).toBe(false);
    }
  });
});

describe('mkTaxableSupplyDatePlaceholder (_compute_taxable_supply_date_placeholder)', () => {
  test('MK gets the Invoice Date placeholder, others the empty base value', () => {
    expect(mkTaxableSupplyDatePlaceholder('MK')).toBe('Invoice Date');
    expect(mkTaxableSupplyDatePlaceholder('DE')).toBe('');
    expect(mkTaxableSupplyDatePlaceholder(null)).toBe('');
  });
});

describe('mkAccountingDateSource (_get_accounting_date_source)', () => {
  test('the MK taxable supply date wins over invoice_date', () => {
    expect(
      mkAccountingDateSource({
        countryCode: 'MK',
        taxableSupplyDate: '2025-03-20',
        invoiceDate: '2025-05-05',
        date: '2025-05-05',
      }),
    ).toBe('2025-03-20');
  });

  test('without one, invoice_date then date (the base method)', () => {
    expect(
      mkAccountingDateSource({
        countryCode: 'MK',
        taxableSupplyDate: null,
        invoiceDate: '2025-05-05',
        date: '2025-04-01',
      }),
    ).toBe('2025-05-05');
    expect(
      mkAccountingDateSource({
        countryCode: 'MK',
        taxableSupplyDate: null,
        invoiceDate: null,
        date: '2025-04-01',
      }),
    ).toBe('2025-04-01');
    expect(
      mkAccountingDateSource({
        countryCode: 'MK',
        taxableSupplyDate: null,
        invoiceDate: null,
        date: null,
      }),
    ).toBeNull();
  });

  test('a taxable supply date outside MK is ignored (country gate)', () => {
    expect(
      mkAccountingDateSource({
        countryCode: 'DE',
        taxableSupplyDate: '2025-03-20',
        invoiceDate: '2025-05-05',
        date: '2025-04-01',
      }),
    ).toBe('2025-05-05');
  });

  test('mirrors the Odoo test draft expectations', () => {
    // test_taxable_supply_date_with_lock_dates.py: post=False cases all expect
    // the taxable supply date as accounting date.
    for (const [invoiceDate, taxable] of [
      ['2025-05-05', '2025-03-20'],
      ['2025-03-03', '2025-03-20'],
      ['2025-05-05', '2025-05-15'],
      ['2025-03-03', '2025-05-15'],
    ]) {
      expect(
        mkAccountingDateSource({
          countryCode: 'MK',
          taxableSupplyDate: taxable,
          invoiceDate,
          date: invoiceDate,
        }),
      ).toBe(taxable);
    }
  });
});

describe('currency rate dates (_get_invoice/default_currency_rate_date)', () => {
  const base = {
    countryCode: 'MK',
    taxableSupplyDate: '2025-03-20',
    invoiceDate: '2025-05-05',
    today: '2026-06-02',
    createDate: '2026-06-02 10:11:12',
  };

  test('the MK taxable supply date wins for both', () => {
    expect(mkInvoiceCurrencyRateDate(base)).toBe('2025-03-20');
    expect(mkDefaultCurrencyRateDate(base)).toBe('2025-03-20');
  });

  test('otherwise invoice_date, then today / create_date.date()', () => {
    const noTaxable = { ...base, taxableSupplyDate: null };
    expect(mkInvoiceCurrencyRateDate(noTaxable)).toBe('2025-05-05');
    expect(mkDefaultCurrencyRateDate(noTaxable)).toBe('2025-05-05');
    const noInvoice = { ...noTaxable, invoiceDate: null };
    expect(mkInvoiceCurrencyRateDate(noInvoice)).toBe('2026-06-02');
    expect(mkDefaultCurrencyRateDate(noInvoice)).toBe('2026-06-02');
  });

  test('a taxable supply date outside MK is ignored', () => {
    const foreign = { ...base, countryCode: 'DE' };
    expect(mkInvoiceCurrencyRateDate(foreign)).toBe('2025-05-05');
    expect(mkDefaultCurrencyRateDate(foreign)).toBe('2025-05-05');
  });
});
