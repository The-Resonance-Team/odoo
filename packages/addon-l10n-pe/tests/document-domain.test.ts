import { describe, expect, test } from 'bun:test';

import {
  peDocumentsDomain,
  type PeDocumentDomainInput,
  type PeDomainLeaf,
} from '@odoo/addon-l10n-pe';

// Ported from odoo-old/addons/l10n_pe/models/account_move.py:15-36 with the
// base domain of l10n_latam_invoice_document/models/account_move.py:208-220
// (Odoo 20 @ 67611077d3ee).

const leaf = (field: string, operator: string, value: unknown): PeDomainLeaf => [
  field,
  operator,
  value,
];

const IDS: Readonly<Record<string, number>> = {
  document_type01: 101,
  document_type02: 102,
  document_type07: 107,
  document_type08: 108,
  document_type07b: 117,
  document_type08b: 118,
};

const input = (overrides: Partial<PeDocumentDomainInput> = {}): PeDocumentDomainInput => ({
  moveType: 'out_invoice',
  debitOriginId: null,
  companyCountryCode: 'PE',
  companyFiscalCountryId: 900,
  l10nLatamUseDocuments: true,
  journalType: 'sale',
  originalDocumentTypeXmlid: null,
  partnerSunatIdCode: '6',
  documentTypeIdByXmlid: IDS,
  ...overrides,
});

const BASE_INVOICE: PeDomainLeaf[] = [
  leaf('internal_type', 'in', ['invoice', 'debit_note', 'all']),
  leaf('country_id', '=', 900),
];
const CODE_FILTER = leaf('code', 'in', ['01', '03', '07', '08', '20', '40']);

describe('peDocumentsDomain', () => {
  test('a non-PE company address returns the base domain', () => {
    expect(peDocumentsDomain(input({ companyCountryCode: 'US' }))).toEqual(BASE_INVOICE);
  });

  test('journals without LATAM documents or not of type sale return the base domain', () => {
    expect(peDocumentsDomain(input({ l10nLatamUseDocuments: false }))).toEqual(BASE_INVOICE);
    expect(peDocumentsDomain(input({ journalType: 'purchase' }))).toEqual(BASE_INVOICE);
  });

  test('a PE sale invoice with a RUC partner only adds the code filter', () => {
    expect(peDocumentsDomain(input())).toEqual([...BASE_INVOICE, CODE_FILTER]);
  });

  test('a PE sale invoice without a RUC partner is restricted to boleta types', () => {
    expect(peDocumentsDomain(input({ partnerSunatIdCode: null }))).toEqual([
      ...BASE_INVOICE,
      CODE_FILTER,
      leaf('id', 'in', [118, 102, 117]),
    ]);
  });

  test('the no-RUC restriction only applies to out_invoice', () => {
    expect(peDocumentsDomain(input({ moveType: 'in_invoice', partnerSunatIdCode: null }))).toEqual([
      leaf('internal_type', 'in', ['invoice', 'debit_note', 'all']),
      leaf('country_id', '=', 900),
      CODE_FILTER,
    ]);
  });

  test('refunds use the credit_note internal type', () => {
    expect(peDocumentsDomain(input({ moveType: 'out_refund' })).slice(0, 2)).toEqual([
      leaf('internal_type', 'in', ['credit_note', 'all']),
      leaf('country_id', '=', 900),
    ]);
  });

  test('receipts have no internal type of their own', () => {
    expect(peDocumentsDomain(input({ moveType: 'in_receipt' }))[0]).toEqual(
      leaf('internal_type', 'in', ['all']),
    );
  });

  test('a debit note appends the debit_note equality leaf', () => {
    expect(peDocumentsDomain(input({ debitOriginId: 55 }))).toEqual([
      leaf('internal_type', 'in', ['debit_note', 'all']),
      leaf('country_id', '=', 900),
      leaf('internal_type', '=', 'debit_note'),
      CODE_FILTER,
    ]);
  });

  test('the original document type selects its e-invoice family', () => {
    expect(peDocumentsDomain(input({ originalDocumentTypeXmlid: 'document_type01' }))).toEqual([
      ...BASE_INVOICE,
      leaf('id', 'in', [101, 107, 108]),
      CODE_FILTER,
    ]);
    expect(
      peDocumentsDomain(
        input({ moveType: 'out_refund', originalDocumentTypeXmlid: 'document_type07b' }),
      ),
    ).toEqual([
      leaf('internal_type', 'in', ['credit_note', 'all']),
      leaf('country_id', '=', 900),
      leaf('id', 'in', [102, 117, 118]),
      CODE_FILTER,
    ]);
  });

  test('a document type outside the two families adds no id filter', () => {
    expect(peDocumentsDomain(input({ originalDocumentTypeXmlid: 'document_type50' }))).toEqual([
      ...BASE_INVOICE,
      CODE_FILTER,
    ]);
    expect(peDocumentsDomain(input({ originalDocumentTypeXmlid: null })).length).toBe(3);
  });

  test('an unmapped document type id fails loudly', () => {
    expect(() =>
      peDocumentsDomain(
        input({ originalDocumentTypeXmlid: 'document_type01', documentTypeIdByXmlid: {} }),
      ),
    ).toThrow('unknown document type xmlid: document_type01');
  });
});
