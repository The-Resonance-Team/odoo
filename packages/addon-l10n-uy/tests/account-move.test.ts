import { describe, expect, test } from 'bun:test';

import {
  UY_DOCUMENT_TYPES,
  UY_DOC_SUBTYPES,
  uyDocumentsDomain,
  uyDocumentSubtypeCodes,
  uyFormattedSequence,
  uyStartingSequence,
  type UyDocumentTypeDomainRow,
} from '@odoo/addon-l10n-uy';

const countryId = 1;
const documentTypes: readonly UyDocumentTypeDomainRow[] = UY_DOCUMENT_TYPES.map((row) => ({
  code: row.code,
  internalType: row.internalType,
  countryId,
}));

const domain = (overrides: Partial<Parameters<typeof uyDocumentsDomain>[0]>) =>
  uyDocumentsDomain({
    moveType: 'out_invoice',
    debitOrigin: false,
    documentTypes,
    companyFiscalCountryId: countryId,
    moveCountryCode: 'UY',
    originalDocumentTypeCode: null,
    ...overrides,
  });

describe('UY document families (l10n_uy account_move.py)', () => {
  test('declares the five families', () => {
    expect(UY_DOC_SUBTYPES).toHaveLength(5);
    expect(UY_DOC_SUBTYPES[0]).toEqual(['0']);
    expect(UY_DOC_SUBTYPES[3]).toEqual(['121', '122', '123', '221', '222', '223']);
  });

  test('matches a code to its family and nothing for unknown codes', () => {
    expect(uyDocumentSubtypeCodes('121')).toEqual(['121', '122', '123', '221', '222', '223']);
    expect(uyDocumentSubtypeCodes('0')).toEqual(['0']);
    expect(uyDocumentSubtypeCodes('999')).toBeNull();
  });
});

describe('UY sequence formatting (l10n_uy account_move.py)', () => {
  test('formats the document prefix with a seven-digit number', () => {
    expect(uyFormattedSequence('e-FCE')).toBe('e-FCE A0000000');
    expect(uyFormattedSequence('e-FCE', 42)).toBe('e-FCE A0000042');
    expect(uyFormattedSequence('FC', 1234567)).toBe('FC A1234567');
  });

  test('starts a sequence only for documents in a UY fiscal country', () => {
    const base = { useDocuments: true, fiscalCountryCode: 'UY', documentCodePrefix: 'e-FC' };
    expect(uyStartingSequence(base)).toBe('e-FC A0000000');
    expect(uyStartingSequence({ ...base, useDocuments: false })).toBeNull();
    expect(uyStartingSequence({ ...base, fiscalCountryCode: 'AR' })).toBeNull();
    expect(uyStartingSequence({ ...base, documentCodePrefix: null })).toBeNull();
    expect(uyStartingSequence({ ...base, documentCodePrefix: '' })).toBe(' A0000000');
  });
});

describe('UY document domain builder (l10n_uy account_move.py)', () => {
  test('an invoice domain is internal types plus the fiscal country', () => {
    expect(domain({})).toEqual([
      ['internal_type', 'in', ['invoice', 'debit_note', 'all']],
      ['country_id', '=', countryId],
    ]);
  });

  test('a refund of an export e-invoice only offers the matching credit notes', () => {
    expect(domain({ moveType: 'out_refund', originalDocumentTypeCode: '121' })).toEqual([
      ['internal_type', 'in', ['credit_note', 'all']],
      ['country_id', '=', countryId],
      ['code', 'in', ['122', '222']],
    ]);
  });

  test('a refund of an e-ticket only offers the matching e-ticket credit notes', () => {
    expect(domain({ moveType: 'out_refund', originalDocumentTypeCode: '101' })).toEqual([
      ['internal_type', 'in', ['credit_note', 'all']],
      ['country_id', '=', countryId],
      ['code', 'in', ['102', '202']],
    ]);
  });

  test('a debit note of an export e-invoice only offers the matching debit notes', () => {
    expect(domain({ debitOrigin: true, originalDocumentTypeCode: '121' })).toEqual([
      ['internal_type', 'in', ['debit_note', 'all']],
      ['country_id', '=', countryId],
      ['code', 'in', ['123', '223']],
    ]);
  });

  test('a supplier refund selects credit notes', () => {
    expect(domain({ moveType: 'in_refund' })[0]).toEqual([
      'internal_type',
      'in',
      ['credit_note', 'all'],
    ]);
  });

  test('no code filter without a UY move country or a matching origin family', () => {
    expect(
      domain({ moveType: 'out_refund', moveCountryCode: 'AR', originalDocumentTypeCode: '121' }),
    ).toHaveLength(2);
    expect(domain({ moveType: 'out_refund', originalDocumentTypeCode: null })).toHaveLength(2);
    expect(domain({ moveType: 'out_refund', originalDocumentTypeCode: '999' })).toHaveLength(2);
  });

  test('available codes are restricted to the company country', () => {
    const mixed = documentTypes.map((row, index) => ({
      ...row,
      countryId: index % 2 === 0 ? countryId : 2,
    }));
    const terms = domain({
      moveType: 'out_refund',
      originalDocumentTypeCode: '121',
      documentTypes: mixed,
    });
    const codeTerm = terms[2];
    expect(codeTerm?.[0]).toBe('code');
    const codes = codeTerm?.[2] as readonly string[];
    // Every even-index row is available; only 122 and 222 belong to the family.
    for (const code of codes) expect(['122', '222']).toContain(code);
  });
});
