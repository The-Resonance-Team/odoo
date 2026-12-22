import { describe, expect, test } from 'bun:test';

import { ksefInvoiceType, relatedAdvanceInvoiceNumbers } from '@odoo/addon-l10n-pl-edi';

// l10n_pl_edi/models/account_move.py:75-135. Odoo reads real recordsets; here
// the same field values are passed directly.
describe('_l10n_pl_edi_get_ksef_invoice_type (account_move.py:75-111)', () => {
  test('a standard sale invoice is VAT', () => {
    expect(ksefInvoiceType({ moveType: 'out_invoice', invoiceLines: [] })).toBe('VAT');
  });

  test('a refund without origin is KOR', () => {
    expect(ksefInvoiceType({ moveType: 'out_refund', invoiceLines: [] })).toBe('KOR');
  });

  test('a refund follows its origin type', () => {
    const cases = [
      ['ZAL', 'KOR_ZAL'],
      ['ROZ', 'KOR_ROZ'],
      ['VAT', 'KOR'],
      ['KOR', 'KOR'],
    ] as const;
    for (const [originType, expected] of cases) {
      expect(
        ksefInvoiceType({
          moveType: 'out_refund',
          reversedEntryType: originType,
          invoiceLines: [],
        }),
      ).toBe(expected);
    }
  });

  test('downpayment lines alone are ZAL', () => {
    expect(
      ksefInvoiceType({
        moveType: 'out_invoice',
        invoiceLines: [{ isDownpayment: true, priceSubtotal: 100, currencyRounding: 0.01 }],
      }),
    ).toBe('ZAL');
  });

  test('regular lines plus a deducted downpayment are ROZ', () => {
    expect(
      ksefInvoiceType({
        moveType: 'out_invoice',
        invoiceLines: [
          { isDownpayment: true, priceSubtotal: -100, currencyRounding: 0.01 },
          { isDownpayment: false, priceSubtotal: 200, currencyRounding: 0.01 },
        ],
      }),
    ).toBe('ROZ');
  });

  test('a positive downpayment with regular lines stays ZAL', () => {
    expect(
      ksefInvoiceType({
        moveType: 'out_invoice',
        invoiceLines: [
          { isDownpayment: true, priceSubtotal: 100, currencyRounding: 0.01 },
          { isDownpayment: false, priceSubtotal: 200, currencyRounding: 0.01 },
        ],
      }),
    ).toBe('ZAL');
  });

  test('a deducted downpayment without regular lines is ZAL', () => {
    expect(
      ksefInvoiceType({
        moveType: 'out_invoice',
        invoiceLines: [{ isDownpayment: true, priceSubtotal: -100, currencyRounding: 0.01 }],
      }),
    ).toBe('ZAL');
  });

  test('zero is not a deducted downpayment at the currency rounding', () => {
    expect(
      ksefInvoiceType({
        moveType: 'out_invoice',
        invoiceLines: [
          { isDownpayment: true, priceSubtotal: -0.004, currencyRounding: 0.01 },
          { isDownpayment: false, priceSubtotal: 200, currencyRounding: 0.01 },
        ],
      }),
    ).toBe('ZAL');
  });

  test('purchase invoices are VAT', () => {
    expect(ksefInvoiceType({ moveType: 'in_invoice', invoiceLines: [] })).toBe('VAT');
  });
});

describe('_l10n_pl_edi_get_related_invoices (account_move.py:113-135)', () => {
  test('posted ZAL invoices of the sale orders, deduplicated in order', () => {
    expect(
      relatedAdvanceInvoiceNumbers(1, [
        { id: 2, state: 'posted', name: 'A', invoiceType: 'ZAL' },
        { id: 3, state: 'draft', name: 'B', invoiceType: 'ZAL' },
        { id: 4, state: 'posted', name: 'C', invoiceType: 'VAT' },
        { id: 5, state: 'posted', name: 'A', invoiceType: 'ZAL' },
        { id: 1, state: 'posted', name: 'D', invoiceType: 'ZAL' },
      ]),
    ).toEqual(['A']);
  });

  test('no previous invoice gives an empty list', () => {
    expect(relatedAdvanceInvoiceNumbers(1, [])).toEqual([]);
  });
});
