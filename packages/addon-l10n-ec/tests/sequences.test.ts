import { describe, expect, test } from 'bun:test';

import {
  ecFormattedSequence,
  ecSkipFormatDocumentNumber,
  ecStartingSequence,
} from '@odoo/addon-l10n-ec';

describe('EC formatted sequence (account_move.py:186-193)', () => {
  test('is "prefix entity-emission-000000000"', () => {
    expect(ecFormattedSequence({ docCodePrefix: 'Fact', entity: '001', emission: '001' })).toBe(
      'Fact 001-001-000000000',
    );
    expect(
      ecFormattedSequence({ docCodePrefix: 'NotCr', entity: '001', emission: '002', number: 123 }),
    ).toBe('NotCr 001-002-000000123');
  });

  test("renders an unset Char as Python's False and pads the integer part to 9", () => {
    expect(ecFormattedSequence({ docCodePrefix: 'Fact', entity: false, emission: null })).toBe(
      'Fact False-False-000000000',
    );
    expect(
      ecFormattedSequence({ docCodePrefix: 'X', entity: '1', emission: '2', number: -5 }),
    ).toBe('X 1-2--00000005');
  });
});

describe('starting sequence (account_move.py:195-205)', () => {
  const documentType = { docCodePrefix: 'Fact', entity: '001', emission: '001' };

  test('uses the EC format for Ecuadorian documents with a document type', () => {
    expect(
      ecStartingSequence({
        useDocuments: true,
        companyCountryCode: 'EC',
        documentType,
      }),
    ).toBe('Fact 001-001-000000000');
  });

  test('falls through to the base sequence otherwise', () => {
    const facts = { useDocuments: true, companyCountryCode: 'EC', documentType };
    expect(ecStartingSequence({ ...facts, useDocuments: false })).toBeNull();
    expect(ecStartingSequence({ ...facts, companyCountryCode: 'PE' })).toBeNull();
    expect(ecStartingSequence({ ...facts, documentType: null })).toBeNull();
  });
});

describe('skip document-number format (account_move.py:207-220)', () => {
  const facts = {
    countryCode: 'EC',
    documentTypeInternalType: 'credit_note',
    partnerCountryCode: 'US',
    moveType: 'in_refund',
    journalType: 'purchase',
  };

  test('allows any number for a foreign partner on a purchase credit note', () => {
    expect(ecSkipFormatDocumentNumber(facts)).toBe(true);
    expect(ecSkipFormatDocumentNumber({ ...facts, documentTypeInternalType: 'debit_note' })).toBe(
      true,
    );
  });

  test('keeps the format for an Ecuadorian partner', () => {
    expect(ecSkipFormatDocumentNumber({ ...facts, partnerCountryCode: 'EC' })).toBe(false);
  });

  test('keeps the format outside a purchase credit note', () => {
    expect(ecSkipFormatDocumentNumber({ ...facts, journalType: 'sale' })).toBe(false);
    expect(ecSkipFormatDocumentNumber({ ...facts, moveType: 'in_invoice' })).toBe(false);
    expect(ecSkipFormatDocumentNumber({ ...facts, documentTypeInternalType: 'invoice' })).toBe(
      false,
    );
  });

  test("is false outside Ecuador (Odoo drops super()'s result)", () => {
    expect(ecSkipFormatDocumentNumber({ ...facts, countryCode: 'PE' })).toBe(false);
  });
});
