import { describe, expect, test } from 'bun:test';

import {
  UY_DOCUMENT_TYPES,
  UyError,
  formatUyDocumentNumber,
  type UyDocumentNumberType,
} from '@odoo/addon-l10n-uy';

const eInvoice: UyDocumentNumberType = { code: '111', name: 'e-Invoice', countryCode: 'UY' };

const thrown = (run: () => unknown): UyError => {
  try {
    run();
  } catch (error) {
    return error as UyError;
  }
  throw new Error('expected formatting to throw');
};

describe('formatUyDocumentNumber (l10n_uy l10n_latam_document_type.py)', () => {
  test('formats the series and pads the number to seven digits', () => {
    expect(formatUyDocumentNumber('A1', eInvoice)).toBe('A0000001');
    expect(formatUyDocumentNumber('ab123', eInvoice)).toBe('AB0000123');
    expect(formatUyDocumentNumber('ab1234567', eInvoice)).toBe('AB1234567');
    expect(formatUyDocumentNumber('  A12  ', eInvoice)).toBe('A0000012');
  });

  test('an empty UY number is False (ported as null)', () => {
    expect(formatUyDocumentNumber('', eInvoice)).toBeNull();
  });

  test('code 0 returns the number untouched, without stripping', () => {
    expect(formatUyDocumentNumber('  raw  ', { ...eInvoice, code: '0' })).toBe('  raw  ');
  });

  test('a non-UY document type delegates to the base identity', () => {
    expect(formatUyDocumentNumber('', { ...eInvoice, countryCode: 'AR' })).toBe('');
    expect(formatUyDocumentNumber('AR123', { ...eInvoice, countryCode: 'AR' })).toBe('AR123');
  });

  test('rejects a missing/overlong series, missing/overlong number or several runs', () => {
    for (const value of ['1A', 'ABC1', 'A12345678', '12-34', 'ABC', 'A1B2']) {
      expect(thrown(() => formatUyDocumentNumber(value, eInvoice)).code).toBe(
        'invalid_document_number',
      );
    }
  });

  test('keeps the Odoo error text with its examples', () => {
    const error = thrown(() => formatUyDocumentNumber('ABC1', eInvoice));
    expect(error.message).toContain('ABC1 is not a valid value for e-Invoice.');
    expect(error.message).toContain('maximum of 2 letters for the first part and 7 numbers');
    expect(error.message).toContain('- XX0000001\n - YY0000123\n - A0000001');
  });

  test('works on the bundled document type rows', () => {
    const exportInvoice = UY_DOCUMENT_TYPES.find((row) => row.xmlid === 'dc_e_inv_exp');
    if (!exportInvoice) throw new Error('missing dc_e_inv_exp');
    expect(
      formatUyDocumentNumber('x7', {
        code: exportInvoice.code,
        name: exportInvoice.name.en_US ?? '',
        countryCode: exportInvoice.countryCode,
      }),
    ).toBe('X0000007');
  });
});
