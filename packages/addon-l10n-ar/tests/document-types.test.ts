import { describe, expect, test } from 'bun:test';

import {
  AR_CODES_USED_FOR_INVOICE_AND_REFUND,
  AR_DOCUMENT_TYPE_LETTERS,
  L10nArError,
  documentNumberParts,
  formatArDocumentNumber,
  formattedSequence,
  includeVat,
  startingSequence,
  isArRefundInvoice,
  isManualDocumentNumber,
  isTransparencyDocument,
} from '@odoo/addon-l10n-ar';

const thrown = (run: () => unknown): L10nArError => {
  try {
    run();
  } catch (error) {
    return error as L10nArError;
  }
  throw new Error('expected the call to throw');
};

describe('document type letters', () => {
  test('pins the nine ARCA letters', () => {
    expect(AR_DOCUMENT_TYPE_LETTERS.map((letter) => letter.value)).toEqual([
      'A',
      'B',
      'C',
      'E',
      'M',
      'T',
      'R',
      'X',
      'I',
    ]);
  });
});

describe('formatArDocumentNumber (l10n_latam_document_type.py:34-82)', () => {
  test('zero-fills both parts to 5 and 8 characters', () => {
    // Python '{:>05s}-{:>08s}' zero-fills the string parts.
    expect(
      formatArDocumentNumber({
        documentNumber: '1-1',
        code: '1',
        countryCode: 'AR',
        name: 'INVOICES A',
      }),
    ).toBe('00001-00000001');
    expect(
      formatArDocumentNumber({ documentNumber: '0001-00000001', code: '1', countryCode: 'AR' }),
    ).toBe('00001-00000001');
    expect(
      formatArDocumentNumber({ documentNumber: '00001-00000001', code: '1', countryCode: 'AR' }),
    ).toBe('00001-00000001');
  });

  test('leaves non-AR types to the base module and keeps an empty number as false', () => {
    expect(
      formatArDocumentNumber({ documentNumber: '1-1', code: '1', countryCode: 'US' }),
    ).toBeNull();
    expect(formatArDocumentNumber({ documentNumber: '', code: '1', countryCode: 'AR' })).toBe(
      false,
    );
    expect(formatArDocumentNumber({ documentNumber: 'abc', code: '', countryCode: 'AR' })).toBe(
      'abc',
    );
  });

  test('validates import dispatch numbers by their 16 characters', () => {
    expect(
      formatArDocumentNumber({ documentNumber: '1234567890123456', code: '66', countryCode: 'AR' }),
    ).toBe('1234567890123456');
    const error = thrown(() =>
      formatArDocumentNumber({
        documentNumber: '123456789012345',
        code: '67',
        countryCode: 'AR',
        name: 'IMPORT',
      }),
    );
    expect(error).toBeInstanceOf(L10nArError);
    expect(error.code).toBe('invalid_import_dispatch_number');
    expect(error.message).toContain('The number of import Dispatch must be 16 characters.');
  });

  test('rejects a malformed POS-number with the source message', () => {
    const error = thrown(() =>
      formatArDocumentNumber({
        documentNumber: '123456-1',
        code: '1',
        countryCode: 'AR',
        name: 'INVOICES A',
      }),
    );
    expect(error.code).toBe('invalid_document_number');
    expect(error.message).toContain('is not a valid value for INVOICES A.');
    expect(error.message).toContain('* 00001-00000001');
    expect(() =>
      formatArDocumentNumber({ documentNumber: 'abc-1', code: '1', countryCode: 'AR' }),
    ).toThrow(L10nArError);
    expect(() =>
      formatArDocumentNumber({ documentNumber: '1', code: '1', countryCode: 'AR' }),
    ).toThrow(L10nArError);
  });
});

describe('document number parts (account_move.py:15-21)', () => {
  test('splits POS and number, and zeroes import dispatches', () => {
    expect(documentNumberParts('0001-00000001', '1')).toEqual({ pointOfSale: 1, invoiceNumber: 1 });
    expect(documentNumberParts('00077-00000077', '60')).toEqual({
      pointOfSale: 77,
      invoiceNumber: 77,
    });
    expect(documentNumberParts('1234567890123456', '66')).toEqual({
      pointOfSale: 0,
      invoiceNumber: 0,
    });
  });

  test('rejects a number without exactly one dash', () => {
    expect(() => documentNumberParts('1', '1')).toThrow(L10nArError);
  });
});

describe('invoice document decisions', () => {
  test('the shared invoice/refund codes', () => {
    expect(AR_CODES_USED_FOR_INVOICE_AND_REFUND).toEqual(['99', '186', '188', '189', '60']);
    expect(isArRefundInvoice({ documentTypeCode: '60', moveType: 'out_refund' })).toBe(true);
    expect(isArRefundInvoice({ documentTypeCode: '60', moveType: 'in_refund' })).toBe(true);
    expect(isArRefundInvoice({ documentTypeCode: '61', moveType: 'out_refund' })).toBe(false);
    expect(isArRefundInvoice({ documentTypeCode: '60', moveType: 'out_invoice' })).toBe(false);
  });

  test('transparency documents are 6, 7 and 8', () => {
    expect(isTransparencyDocument('6')).toBe(true);
    expect(isTransparencyDocument('8')).toBe(true);
    expect(isTransparencyDocument('9')).toBe(false);
    expect(isTransparencyDocument(null)).toBe(false);
  });

  test('VAT is included for letters B, C, X and R', () => {
    for (const letter of ['B', 'C', 'X', 'R']) expect(includeVat(letter)).toBe(true);
    for (const letter of ['A', 'E', 'M', 'I', null]) expect(includeVat(letter)).toBe(false);
  });

  test('manual numbering needs a document journal that is not an ARCA POS', () => {
    expect(
      isManualDocumentNumber({
        countryCode: 'AR',
        useDocuments: true,
        journalType: 'sale',
        isArPos: false,
      }),
    ).toBe(true);
    expect(
      isManualDocumentNumber({
        countryCode: 'AR',
        useDocuments: true,
        journalType: 'purchase',
        isArPos: false,
      }),
    ).toBe(true);
    expect(
      isManualDocumentNumber({
        countryCode: 'AR',
        useDocuments: true,
        journalType: 'sale',
        isArPos: true,
      }),
    ).toBe(false);
    expect(
      isManualDocumentNumber({
        countryCode: 'AR',
        useDocuments: false,
        journalType: 'sale',
        isArPos: false,
      }),
    ).toBe(false);
    expect(
      isManualDocumentNumber({
        countryCode: 'US',
        useDocuments: true,
        journalType: 'sale',
        isArPos: false,
      }),
    ).toBeNull();
  });
});

describe('sequence helpers (account_move.py:284-294)', () => {
  test('formats the document prefix, the 5-digit POS and the 8-digit number', () => {
    expect(formattedSequence({ docCodePrefix: 'FA-A', posNumber: 1, number: 1 })).toBe(
      'FA-A 00001-00000001',
    );
    expect(formattedSequence({ docCodePrefix: 'FA-A', posNumber: 12345 })).toBe(
      'FA-A 12345-00000000',
    );
  });

  test('only AR document journals have a starting sequence', () => {
    const base = {
      useDocuments: true,
      fiscalCountryCode: 'AR',
      hasDocumentType: true,
      docCodePrefix: 'FA-A',
      posNumber: 1,
    };
    expect(startingSequence(base)).toBe('FA-A 00001-00000000');
    expect(startingSequence({ ...base, hasDocumentType: false })).toBeNull();
    expect(startingSequence({ ...base, fiscalCountryCode: 'US' })).toBeNull();
    expect(startingSequence({ ...base, useDocuments: false })).toBeNull();
  });
});
