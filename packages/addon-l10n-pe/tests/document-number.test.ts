import { describe, expect, test } from 'bun:test';

import { formatPePurchaseDocumentNumber } from '@odoo/addon-l10n-pe';

// Ported from odoo-old/addons/l10n_pe/models/account_move.py:38-67
// (Odoo 20 @ 67611077d3ee).

const invoiceType = {
  code: '01',
  countryCode: 'PE',
  docCodePrefix: 'F',
} as const;

describe('formatPePurchaseDocumentNumber', () => {
  test('pads the sequence after the first dash to 8 characters', () => {
    expect(
      formatPePurchaseDocumentNumber({
        journalType: 'purchase',
        documentType: invoiceType,
        documentNumber: 'F01-32',
        name: 'F01-32',
      }),
    ).toEqual({
      documentNumber: 'F01-00000032',
      expectedName: 'F F01-00000032',
      nameChanged: true,
    });
  });

  test('an already formatted number keeps the name', () => {
    expect(
      formatPePurchaseDocumentNumber({
        journalType: 'purchase',
        documentType: invoiceType,
        documentNumber: 'F01-00000032',
        name: 'F F01-00000032',
      }),
    ).toEqual({
      documentNumber: 'F01-00000032',
      expectedName: 'F F01-00000032',
      nameChanged: false,
    });
  });

  test('a sequence longer than 8 characters is not truncated', () => {
    expect(
      formatPePurchaseDocumentNumber({
        journalType: 'purchase',
        documentType: invoiceType,
        documentNumber: 'F01-123456789',
        name: null,
      })?.documentNumber,
    ).toBe('F01-123456789');
  });

  test('extra dashes are dropped like Python split("-")', () => {
    expect(
      formatPePurchaseDocumentNumber({
        journalType: 'purchase',
        documentType: invoiceType,
        documentNumber: 'F01-1-2',
        name: null,
      })?.documentNumber,
    ).toBe('F01-00000001');
  });

  test('an unset prefix renders like the Python f-string', () => {
    expect(
      formatPePurchaseDocumentNumber({
        journalType: 'purchase',
        documentType: { ...invoiceType, docCodePrefix: null },
        documentNumber: 'F01-1',
        name: null,
      })?.expectedName,
    ).toBe('False F01-00000001');
  });

  test('only purchase documents of type 01/03/07/08 from PE are reviewed', () => {
    const base = {
      journalType: 'purchase',
      documentType: invoiceType,
      documentNumber: 'F01-1',
      name: null,
    };
    expect(formatPePurchaseDocumentNumber({ ...base, journalType: 'sale' })).toBeNull();
    expect(
      formatPePurchaseDocumentNumber({ ...base, documentType: { ...invoiceType, code: '20' } }),
    ).toBeNull();
    expect(
      formatPePurchaseDocumentNumber({
        ...base,
        documentType: { ...invoiceType, countryCode: 'CL' },
      }),
    ).toBeNull();
    expect(formatPePurchaseDocumentNumber({ ...base, documentNumber: 'F011' })).toBeNull();
    expect(formatPePurchaseDocumentNumber({ ...base, documentType: null })).toBeNull();
  });
});
