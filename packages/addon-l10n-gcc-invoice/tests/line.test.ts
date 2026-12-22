import { describe, expect, test } from 'bun:test';

import {
  gccLineName,
  gccSectionTaxAmount,
  gccSectionTotal,
  gccTaxAmount,
  withGccTaxAmount,
  withGccTaxAmounts,
} from '@odoo/addon-l10n-gcc-invoice';

describe('gccTaxAmount (l10n_gcc_invoice account_move.py:47-50)', () => {
  test('is price_total minus price_subtotal', () => {
    expect(gccTaxAmount({ priceTotal: 110, priceSubtotal: 100 })).toBe(10);
  });

  test('is negative when tax is refunded', () => {
    expect(gccTaxAmount({ priceTotal: 100, priceSubtotal: 110 })).toBe(-10);
  });

  test('is zero without tax', () => {
    expect(gccTaxAmount({ priceTotal: 100, priceSubtotal: 100 })).toBe(0);
  });
});

describe('withGccTaxAmount / withGccTaxAmounts (account_move.py:44,62-70)', () => {
  test('adds the tax amount and keeps every other field', () => {
    const line = { name: 'Chair', quantity: 2, priceTotal: 121, priceSubtotal: 100 };
    expect(withGccTaxAmount(line)).toEqual({
      name: 'Chair',
      quantity: 2,
      priceTotal: 121,
      priceSubtotal: 100,
      l10nGccInvoiceTaxAmount: 21,
    });
  });

  test('maps every child line in order', () => {
    const lines = [
      { name: 'A', priceTotal: 110, priceSubtotal: 100 },
      { name: 'B', priceTotal: 55, priceSubtotal: 50 },
    ];
    expect(withGccTaxAmounts(lines)).toEqual([
      { name: 'A', priceTotal: 110, priceSubtotal: 100, l10nGccInvoiceTaxAmount: 10 },
      { name: 'B', priceTotal: 55, priceSubtotal: 50, l10nGccInvoiceTaxAmount: 5 },
    ]);
  });

  test('an empty list stays empty', () => {
    expect(withGccTaxAmounts([])).toEqual([]);
  });
});

describe('gccSectionTotal / gccSectionTaxAmount (account_move.py:72-78)', () => {
  const lines = [
    { priceTotal: 110, priceSubtotal: 100 },
    { priceTotal: 55, priceSubtotal: 50 },
  ];

  test('sums price_total over the section lines', () => {
    expect(gccSectionTotal(lines)).toBe(165);
  });

  test('sums the tax amounts over the section lines', () => {
    expect(gccSectionTaxAmount(lines)).toBe(15);
  });

  test('an empty section sums to zero', () => {
    expect(gccSectionTotal([])).toBe(0);
    expect(gccSectionTaxAmount([])).toBe(0);
  });
});

describe('gccLineName (l10n_gcc_invoice account_move.py:52-60)', () => {
  const product = { ar: 'كرسي', en: 'Chair', partnerLang: 'Chaise' };

  test('uses the partner-language product name when the label is the English name', () => {
    expect(gccLineName({ name: 'Chair', product })).toBe('Chaise');
  });

  test('uses the partner-language product name when the label is the Arabic name', () => {
    expect(gccLineName({ name: 'كرسي', product })).toBe('Chaise');
  });

  test('keeps a custom label', () => {
    expect(gccLineName({ name: 'Custom line', product })).toBe('Custom line');
  });

  test('keeps the label when the line has no product', () => {
    expect(gccLineName({ name: 'Chair', product: null })).toBe('Chair');
  });

  test('compares against both names even when they are equal', () => {
    const untranslated = { ar: 'Chair', en: 'Chair', partnerLang: 'Chaise' };
    expect(gccLineName({ name: 'Chair', product: untranslated })).toBe('Chaise');
  });
});
