import { describe, expect, test } from 'bun:test';

import {
  EC_DOCUMENTS_MAPPING,
  EC_DOCUMENT_TYPES,
  EcUserError,
  ecDocumentDomainTerms,
  ecDocumentsAllowed,
  ecSequenceDocumentTypeFilter,
  formatEcDocumentNumber,
} from '@odoo/addon-l10n-ec';

const creditNote = {
  countryCode: 'EC',
  displayName: '(04) Nota de Crédito',
  checkFormat: true,
};

describe('document mapping (account_move.py:17-128)', () => {
  test('keeps the ATS codes Odoo declares', () => {
    expect(Object.keys(EC_DOCUMENTS_MAPPING).sort()).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
      '07',
      '09',
      '20',
      '21',
    ]);
    expect(EC_DOCUMENTS_MAPPING['01']).toHaveLength(17);
    expect(EC_DOCUMENTS_MAPPING['07']).toEqual(['ec_dt_01', 'ec_dt_04', 'ec_dt_05']);
    expect(EC_DOCUMENTS_MAPPING['01']).toContain('ec_dt_45');
  });

  test('every mapped ref is a document type of the bundle', () => {
    const known = new Set(EC_DOCUMENT_TYPES.map((type) => type.xmlid));
    for (const refs of Object.values(EC_DOCUMENTS_MAPPING)) {
      for (const ref of refs) expect(known.has(ref)).toBe(true);
    }
  });

  test('allowed documents drop the refs that do not resolve', () => {
    expect(ecDocumentsAllowed('01')).toHaveLength(17);
    expect(ecDocumentsAllowed('01', (ref) => ref === 'ec_dt_01')).toEqual(['ec_dt_01']);
    expect(ecDocumentsAllowed('99')).toEqual([]);
    expect(ecDocumentsAllowed(null)).toEqual([]);
  });
});

describe('document number format (l10n_latam_document_type.py:30-40)', () => {
  test('zero-fills the three groups to 3-3-9', () => {
    expect(formatEcDocumentNumber('1-2-3', creditNote)).toBe('001-002-000000003');
    expect(formatEcDocumentNumber('12-34-5678901234', creditNote)).toBe('012-034-567890123');
  });

  test('removes whitespace before matching', () => {
    expect(formatEcDocumentNumber(' 001 - 001 - 123456789 ', creditNote)).toBe('001-001-123456789');
  });

  test("raises Odoo's UserError message for a malformed number", () => {
    try {
      formatEcDocumentNumber('123456', creditNote);
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(EcUserError);
      expect((error as EcUserError).code).toBe('invalid_document_number');
      expect((error as EcUserError).message).toBe(
        'Ecuadorian Document (04) Nota de Crédito must be like 001-001-123456789',
      );
    }
  });

  test('passes non-EC document types through to the base no-op', () => {
    expect(
      formatEcDocumentNumber('anything', {
        countryCode: 'PE',
        displayName: 'Factura',
        checkFormat: true,
      }),
    ).toBe('anything');
  });

  test('only validates when the document type asks for it', () => {
    expect(formatEcDocumentNumber('abc', { ...creditNote, checkFormat: false })).toBe('abc');
  });

  test('an empty number is false', () => {
    expect(formatEcDocumentNumber('', creditNote)).toBe(false);
    expect(formatEcDocumentNumber(false, creditNote)).toBe(false);
  });
});

describe('document domain (account_move.py:138-148)', () => {
  const base = {
    countryCode: 'EC',
    useDocuments: true,
    debitOrigin: false,
    moveType: 'out_invoice',
    atsCode: '04',
    allowedDocumentIds: [1, 2],
  };

  test('adds the invoice type and allowed ids', () => {
    expect(ecDocumentDomainTerms(base)).toEqual([
      ['internal_type', '=', 'invoice'],
      ['id', 'in', [1, 2]],
    ]);
  });

  test('a debit origin asks for debit notes only', () => {
    expect(ecDocumentDomainTerms({ ...base, debitOrigin: true })).toEqual([
      ['internal_type', '=', 'debit_note'],
      ['id', 'in', [1, 2]],
    ]);
  });

  test('a refund only restricts the ids', () => {
    expect(ecDocumentDomainTerms({ ...base, moveType: 'out_refund' })).toEqual([
      ['id', 'in', [1, 2]],
    ]);
  });

  test('is empty outside Ecuador or without documents', () => {
    expect(ecDocumentDomainTerms({ ...base, countryCode: 'PE' })).toEqual([]);
    expect(ecDocumentDomainTerms({ ...base, useDocuments: false })).toEqual([]);
  });
});

describe('last-sequence document filter (account_move.py:159-172)', () => {
  test('returns the ids of the same internal type when documents are used', () => {
    expect(
      ecSequenceDocumentTypeFilter({
        countryCode: 'EC',
        useDocuments: true,
        internalType: 'invoice',
        documentTypeIds: [3, 4],
      }),
    ).toEqual([3, 4]);
  });

  test('is null when no extra condition applies', () => {
    const facts = {
      countryCode: 'EC',
      useDocuments: true,
      internalType: 'invoice',
      documentTypeIds: [3],
    };
    expect(ecSequenceDocumentTypeFilter({ ...facts, countryCode: 'PE' })).toBeNull();
    expect(ecSequenceDocumentTypeFilter({ ...facts, useDocuments: false })).toBeNull();
    expect(ecSequenceDocumentTypeFilter({ ...facts, internalType: null })).toBeNull();
    expect(ecSequenceDocumentTypeFilter({ ...facts, documentTypeIds: [] })).toBeNull();
  });
});
