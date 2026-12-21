import { describe, expect, test } from 'bun:test';

import {
  FI_INVOICE_REFERENCE_MODELS,
  FiError,
  computePaymentReferenceFinnish,
  computePaymentReferenceFinnishRf,
  fiInvoiceReference,
  fiInvoiceReferenceModelOnDelete,
  getFinnishCheckDigit,
  getRfCheckDigits,
  number2numeric,
} from '@odoo/addon-l10n-fi';

// Vectors transcribed from odoo-old addons/l10n_fi/tests/test_references.py
// (validated with the Nordea reference calculator) and the intermediate
// values they imply.
describe('number2numeric', () => {
  test('drops every non-digit', () => {
    expect(number2numeric('INV123')).toBe('123');
    expect(number2numeric('ABC1B2B9C')).toBe('129');
    expect(number2numeric('-1')).toBe('111');
    expect(number2numeric('123456789012345678901234567890')).toBe('1234567890123456789');
  });

  test('pads a short number to three digits with 11', () => {
    expect(number2numeric('1')).toBe('111');
    expect(number2numeric('26')).toBe('126');
  });

  test('keeps three to nineteen digits unchanged', () => {
    expect(number2numeric('132')).toBe('132');
  });

  test('throws without a numeric character', () => {
    expect(() => number2numeric('QWERTY')).toThrow(FiError);
    try {
      number2numeric('QWERTY');
    } catch (error) {
      expect((error as FiError).code).toBe('invoice_number_without_digits');
      expect((error as Error).message).toBe('Invoice number must contain numeric characters');
    }
  });
});

describe('getFinnishCheckDigit', () => {
  test('computes the 7-3-1 check digit from the end', () => {
    expect(getFinnishCheckDigit('123')).toBe('2');
    expect(getFinnishCheckDigit('132')).toBe('6');
    expect(getFinnishCheckDigit('129')).toBe('0');
    expect(getFinnishCheckDigit('111')).toBe('9');
    expect(getFinnishCheckDigit('110')).toBe('6');
    expect(getFinnishCheckDigit('126')).toBe('1');
    expect(getFinnishCheckDigit('1234567890123456789')).toBe('4');
  });

  test('fails closed on a non-digit base', () => {
    expect(() => getFinnishCheckDigit('12A')).toThrow(FiError);
  });
});

describe('getRfCheckDigits', () => {
  test('computes the ISO 11649 check digits', () => {
    expect(getRfCheckDigits('1232')).toBe('11');
    expect(getRfCheckDigits('1326')).toBe('92');
    expect(getRfCheckDigits('1290')).toBe('94');
    expect(getRfCheckDigits('1119')).toBe('55');
    expect(getRfCheckDigits('1106')).toBe('18');
    expect(getRfCheckDigits('1261')).toBe('04');
    expect(getRfCheckDigits('12345678901234567894')).toBe('09');
  });

  test('stays exact for values beyond Number.MAX_SAFE_INTEGER', () => {
    // 30-digit base: the modulo is taken on a value a JS number cannot hold.
    expect(getRfCheckDigits('123456789012345678901234567890')).toHaveLength(2);
  });
});

describe('computePaymentReferenceFinnish', () => {
  test('matches the Odoo reference vectors', () => {
    expect(computePaymentReferenceFinnish('INV123')).toBe('1232');
    expect(computePaymentReferenceFinnish('132')).toBe('1326');
    expect(computePaymentReferenceFinnish('ABC1B2B9C')).toBe('1290');
    expect(computePaymentReferenceFinnish('-1')).toBe('1119');
    expect(computePaymentReferenceFinnish('0')).toBe('1106');
    expect(computePaymentReferenceFinnish('26')).toBe('1261');
    expect(computePaymentReferenceFinnish('123456789012345678901234567890')).toBe(
      '12345678901234567894',
    );
  });

  test('rejects an invoice number without digits', () => {
    expect(() => computePaymentReferenceFinnish('QWERTY')).toThrow(FiError);
  });
});

describe('computePaymentReferenceFinnishRf', () => {
  test('matches the Odoo creditor-reference vectors', () => {
    expect(computePaymentReferenceFinnishRf('INV123')).toBe('RF111232');
    expect(computePaymentReferenceFinnishRf('132')).toBe('RF921326');
    expect(computePaymentReferenceFinnishRf('ABC1B2B9C')).toBe('RF941290');
    expect(computePaymentReferenceFinnishRf('-1')).toBe('RF551119');
    expect(computePaymentReferenceFinnishRf('0')).toBe('RF181106');
    expect(computePaymentReferenceFinnishRf('26')).toBe('RF041261');
    expect(computePaymentReferenceFinnishRf('123456789012345678901234567890')).toBe(
      'RF0912345678901234567894',
    );
  });

  test('rejects an invoice number without digits', () => {
    expect(() => computePaymentReferenceFinnishRf('QWERTY')).toThrow(FiError);
  });
});

describe('journal reference model', () => {
  test('declares the two Finnish selections', () => {
    expect(FI_INVOICE_REFERENCE_MODELS).toEqual([
      { value: 'fi', label: 'Finnish Standard Reference (2024000068)' },
      { value: 'fi_rf', label: 'Finnish Creditor Reference (RF) (RF952024000071)' },
    ]);
  });

  test('falls back to odoo only for the Finnish models', () => {
    expect(fiInvoiceReferenceModelOnDelete('fi')).toBe('odoo');
    expect(fiInvoiceReferenceModelOnDelete('fi_rf')).toBe('odoo');
    expect(fiInvoiceReferenceModelOnDelete('odoo')).toBeNull();
    expect(fiInvoiceReferenceModelOnDelete('partner')).toBeNull();
  });
});

describe('fiInvoiceReference', () => {
  test('dispatches model and source like the four Odoo getters', () => {
    expect(
      fiInvoiceReference({ model: 'fi', type: 'invoice', invoiceName: 'INV123', partnerId: 7 }),
    ).toBe('1232');
    expect(
      fiInvoiceReference({ model: 'fi', type: 'partner', invoiceName: 'INV123', partnerId: 132 }),
    ).toBe('1326');
    expect(
      fiInvoiceReference({ model: 'fi_rf', type: 'invoice', invoiceName: 'INV123', partnerId: 7 }),
    ).toBe('RF111232');
    expect(
      fiInvoiceReference({
        model: 'fi_rf',
        type: 'partner',
        invoiceName: 'INV123',
        partnerId: 132,
      }),
    ).toBe('RF921326');
  });

  test('stringifies numeric partner ids exactly', () => {
    expect(
      fiInvoiceReference({ model: 'fi', type: 'partner', invoiceName: '', partnerId: 132n }),
    ).toBe('1326');
  });
});
