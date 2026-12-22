import { describe, expect, test } from 'bun:test';

import {
  FIK_REFERENCE_MODELS,
  FIK_REFERENCE_MODEL_FALLBACK,
  FIK_REFERENCE_MODEL_NAMES,
  FikReferenceError,
  fikInvoiceReference,
  isFikReferenceModel,
} from '@odoo/addon-l10n-dk-fik';

// Ported from odoo-old/addons/l10n_dk_fik/models/account_move.py
// (Odoo 20 @ 67611077d3ee). The exact reference vectors come from
// odoo-old/addons/account/tests/test_structured_reference.py:53-63, which
// validates FIK references produced by this format.

const CREDITOR = '88655702';

// is_valid_structured_reference_dk (account/tools/structured_reference.py:50-62).
const DK_REFERENCE = /^\+?(?:71<(\d{15})|75<(\d{16}))\+\d{8}<$/;

// python-stdnum luhn.is_valid, transcribed independently of the package.
function luhnIsValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

describe('FIK reference model data (account_journal.py:6, 12-21)', () => {
  test('the two added selection values and their labels', () => {
    expect(FIK_REFERENCE_MODEL_NAMES).toEqual(['dk_fik_71', 'dk_fik_75']);
    expect(FIK_REFERENCE_MODELS.dk_fik_71).toEqual({
      label: 'Denmark FIK Number (+71)',
      prefix: '71',
      maxDigits: 14,
    });
    expect(FIK_REFERENCE_MODELS.dk_fik_75).toEqual({
      label: 'Denmark FIK Number (+75)',
      prefix: '75',
      maxDigits: 15,
    });
  });

  test('membership and the ondelete fallback', () => {
    expect(isFikReferenceModel('dk_fik_71')).toBe(true);
    expect(isFikReferenceModel('dk_fik_75')).toBe(true);
    expect(isFikReferenceModel('odoo')).toBe(false);
    expect(isFikReferenceModel(null)).toBe(false);
    expect(FIK_REFERENCE_MODEL_FALLBACK).toBe('odoo');
  });
});

describe('fikInvoiceReference (account_move.py:11-28)', () => {
  test('matches the Odoo FIK 71 vector', () => {
    expect(
      fikInvoiceReference('dk_fik_71', {
        invoiceName: '123456',
        moveId: 1,
        creditorNumber: CREDITOR,
      }),
    ).toBe('+71<000000001234566+88655702<');
  });

  test('matches the Odoo FIK 75 vector', () => {
    expect(
      fikInvoiceReference('dk_fik_75', {
        invoiceName: '123456',
        moveId: 1,
        creditorNumber: CREDITOR,
      }),
    ).toBe('+75<0000000001234566+88655702<');
  });

  test('uses the digits of a formatted invoice name', () => {
    expect(
      fikInvoiceReference('dk_fik_71', {
        invoiceName: 'INV/2026/0001',
        moveId: 9,
        creditorNumber: CREDITOR,
      }),
    ).toBe('+71<000000202600011+88655702<');
    expect(
      fikInvoiceReference('dk_fik_75', {
        invoiceName: 'INV/2026/0001',
        moveId: 9,
        creditorNumber: CREDITOR,
      }),
    ).toBe('+75<0000000202600011+88655702<');
  });

  test('falls back to the record id when the name has no digits', () => {
    const expected = '+71<000000000000422+88655702<';
    expect(
      fikInvoiceReference('dk_fik_71', {
        invoiceName: 'INV',
        moveId: 42,
        creditorNumber: CREDITOR,
      }),
    ).toBe(expected);
    expect(
      fikInvoiceReference('dk_fik_71', { invoiceName: null, moveId: 42, creditorNumber: CREDITOR }),
    ).toBe(expected);
    expect(fikInvoiceReference('dk_fik_71', { moveId: 42, creditorNumber: CREDITOR })).toBe(
      expected,
    );
  });

  test('accepts exactly the maximum number of digits', () => {
    expect(
      fikInvoiceReference('dk_fik_71', {
        invoiceName: '12345678901234',
        moveId: 1,
        creditorNumber: CREDITOR,
      }),
    ).toBe('+71<123456789012347+88655702<');
    expect(
      fikInvoiceReference('dk_fik_75', {
        invoiceName: '123456789012345',
        moveId: 1,
        creditorNumber: CREDITOR,
      }),
    ).toBe('+75<1234567890123452+88655702<');
  });

  test('raises the Odoo message when the invoice number is too long', () => {
    let error: unknown;
    try {
      fikInvoiceReference('dk_fik_71', {
        invoiceName: '123456789012345',
        moveId: 1,
        creditorNumber: CREDITOR,
      });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(FikReferenceError);
    expect((error as FikReferenceError).message).toBe(
      "FIK 71 reference cannot be generated: invoice number '123456789012345' has more than 14 digits.",
    );
    expect((error as FikReferenceError).code).toBe('too_many_digits');
    expect((error as FikReferenceError).prefix).toBe('71');
    expect((error as FikReferenceError).invoice).toBe('123456789012345');
    expect((error as FikReferenceError).maxDigits).toBe(14);

    expect(() =>
      fikInvoiceReference('dk_fik_75', {
        invoiceName: '1234567890123456',
        moveId: 1,
        creditorNumber: CREDITOR,
      }),
    ).toThrow(
      "FIK 75 reference cannot be generated: invoice number '1234567890123456' has more than 15 digits.",
    );
  });

  test('generated references satisfy the Odoo DK validator and Luhn', () => {
    for (const model of FIK_REFERENCE_MODEL_NAMES) {
      const reference = fikInvoiceReference(model, {
        invoiceName: 'INV/2026/0001',
        moveId: 1,
        creditorNumber: CREDITOR,
      });
      const match = DK_REFERENCE.exec(reference);
      expect(match).not.toBeNull();
      expect(luhnIsValid(match?.[1] ?? match?.[2] ?? '')).toBe(true);
    }
  });
});
