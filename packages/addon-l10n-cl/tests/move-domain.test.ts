import { describe, expect, test } from 'bun:test';

import { checkDocumentNumberIsNumeric, latamDocumentsDomain, SII_VAT } from '@odoo/addon-l10n-cl';

const baseDomain: readonly (readonly [string, string, unknown])[] = [
  ['internal_type', 'in', ['invoice', 'all']],
  ['country_id', '=', 1],
];

const domainInput = {
  fiscalCountryCode: 'CL',
  useDocuments: true,
  journalType: 'purchase',
  moveType: 'in_invoice',
  companyPartnerTaxpayerType: null,
  partnerTaxpayerType: null,
  partnerVat: null,
  partnerCountryCode: 'CL',
};

describe('checkDocumentNumberIsNumeric (account_move.py:19-30)', () => {
  test('rejects a non-numeric folio for a CL company using documents', () => {
    expect(
      checkDocumentNumberIsNumeric({
        companyCountryCode: 'CL',
        useDocuments: true,
        documentNumber: 'ABC123',
      }),
    ).toBe('The DTE document number (folio) must contain only digits.');
    expect(
      checkDocumentNumberIsNumeric({
        companyCountryCode: 'CL',
        useDocuments: true,
        documentNumber: '12-3',
      }),
    ).toBe('The DTE document number (folio) must contain only digits.');
  });

  test('accepts digits, empty numbers and non-CL or non-document moves', () => {
    const ok = ['123', '', null];
    for (const documentNumber of ok) {
      expect(
        checkDocumentNumberIsNumeric({
          companyCountryCode: 'CL',
          useDocuments: true,
          documentNumber,
        }),
      ).toBeNull();
    }
    expect(
      checkDocumentNumberIsNumeric({
        companyCountryCode: 'CL',
        useDocuments: false,
        documentNumber: 'ABC123',
      }),
    ).toBeNull();
    expect(
      checkDocumentNumberIsNumeric({
        companyCountryCode: 'AR',
        useDocuments: true,
        documentNumber: 'ABC123',
      }),
    ).toBeNull();
  });
});

describe('latamDocumentsDomain (account_move.py:32-66)', () => {
  test('falls back to the base domain outside CL or without documents', () => {
    expect(latamDocumentsDomain({ ...domainInput, fiscalCountryCode: 'AR', baseDomain })).toEqual(
      baseDomain,
    );
    expect(latamDocumentsDomain({ ...domainInput, useDocuments: false, baseDomain })).toEqual(
      baseDomain,
    );
    expect(latamDocumentsDomain({ ...domainInput, fiscalCountryCode: null })).toEqual([]);
  });

  test('sale journal: invoices, refunds and the VAT-affected company filter', () => {
    expect(
      latamDocumentsDomain({ ...domainInput, journalType: 'sale', moveType: 'out_invoice' }),
    ).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', ['invoice', 'debit_note', 'invoice_in']],
    ]);
    expect(
      latamDocumentsDomain({
        ...domainInput,
        journalType: 'sale',
        moveType: 'in_invoice',
        companyPartnerTaxpayerType: '1',
      }),
    ).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', ['invoice', 'debit_note', 'invoice_in']],
      ['code', '!=', '71'],
    ]);
    expect(
      latamDocumentsDomain({ ...domainInput, journalType: 'sale', moveType: 'out_refund' }),
    ).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', '=', 'credit_note'],
    ]);
    // No internal-type leaf for other move types (receipts, entries).
    expect(
      latamDocumentsDomain({ ...domainInput, journalType: 'sale', moveType: 'entry' }),
    ).toEqual([['country_id.code', '=', 'CL']]);
  });

  test('purchase journal: one code filter per taxpayer type', () => {
    const tail = (input: Parameters<typeof latamDocumentsDomain>[0]) =>
      latamDocumentsDomain(input).slice(2);
    expect(tail({ ...domainInput, partnerTaxpayerType: '1', partnerVat: '76201224-3' })).toEqual([
      ['code', 'not in', ['39', '70', '71', '914', '911']],
    ]);
    expect(tail({ ...domainInput, partnerTaxpayerType: '1', partnerVat: SII_VAT })).toEqual([
      ['code', 'not in', ['39', '70', '71']],
    ]);
    expect(tail({ ...domainInput, partnerTaxpayerType: '2' })).toEqual([['code', '=', '71']]);
    expect(tail({ ...domainInput, partnerTaxpayerType: '3' })).toEqual([
      ['code', 'in', ['35', '38', '39', '41', '56', '61']],
    ]);
    expect(tail({ ...domainInput, partnerCountryCode: 'AR' })).toEqual([['code', '=', '46']]);
    expect(tail({ ...domainInput, partnerTaxpayerType: '4' })).toEqual([['code', '=', '46']]);
    expect(tail({ ...domainInput })).toEqual([['code', 'in', []]]);
  });

  test('purchase refunds use the credit-note internal type', () => {
    expect(latamDocumentsDomain({ ...domainInput, moveType: 'in_refund' })[1]).toEqual([
      'internal_type',
      '=',
      'credit_note',
    ]);
  });
});
