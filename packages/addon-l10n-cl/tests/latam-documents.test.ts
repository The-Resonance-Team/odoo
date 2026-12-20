import { describe, expect, test } from 'bun:test';

import { latamDocumentsDomain, type ClDocumentsDomainInput } from '@odoo/addon-l10n-cl';

const purchase: ClDocumentsDomainInput = {
  companyFiscalCountryCode: 'CL',
  useDocuments: true,
  journalType: 'purchase',
  moveType: 'in_invoice',
  companyPartnerTaxpayerType: null,
  partnerTaxpayerType: '1',
  partnerVat: '76201224-3',
  partnerCountryCode: 'CL',
};

const invoiceTypes = ['invoice', 'debit_note', 'invoice_in'] as const;

describe('_get_l10n_latam_documents_domain (account_move.py:32-66)', () => {
  test('purchase invoice of a VAT-affected partner excludes fee/DIN/receipt codes', () => {
    expect(latamDocumentsDomain(purchase)).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', 'not in', ['39', '70', '71', '914', '911']],
    ]);
  });

  test('purchase refund uses the credit-note internal type', () => {
    expect(latamDocumentsDomain({ ...purchase, moveType: 'in_refund' })).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', '=', 'credit_note'],
      ['code', 'not in', ['39', '70', '71', '914', '911']],
    ]);
  });

  test('the TGR partner is not excluded from exempt receipts', () => {
    const domain = latamDocumentsDomain({ ...purchase, partnerVat: '60805000-0' });
    expect(domain).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', 'not in', ['39', '70', '71']],
    ]);
  });

  test('taxpayer type 2 sees fee documents only', () => {
    expect(latamDocumentsDomain({ ...purchase, partnerTaxpayerType: '2' })).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', '=', '71'],
    ]);
  });

  test('taxpayer type 3 sees end-consumer receipts', () => {
    expect(latamDocumentsDomain({ ...purchase, partnerTaxpayerType: '3' })).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', 'in', ['35', '38', '39', '41', '56', '61']],
    ]);
  });

  test('taxpayer type 4 and foreign partners see the purchase invoice', () => {
    const expected = [
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', '=', '46'],
    ] as const;
    expect(latamDocumentsDomain({ ...purchase, partnerTaxpayerType: '4' })).toEqual(expected);
    expect(
      latamDocumentsDomain({ ...purchase, partnerTaxpayerType: null, partnerCountryCode: 'PE' }),
    ).toEqual(expected);
  });

  test('an unknown CL taxpayer type matches no document', () => {
    expect(
      latamDocumentsDomain({ ...purchase, partnerTaxpayerType: null, partnerCountryCode: 'CL' }),
    ).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', 'in', []],
    ]);
  });

  test('sale journal: company partner VAT-affected excludes fee receipts', () => {
    const sale = {
      ...purchase,
      journalType: 'sale',
      moveType: 'out_invoice',
      companyPartnerTaxpayerType: '1',
    };
    expect(latamDocumentsDomain(sale)).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', 'in', invoiceTypes],
      ['code', '!=', '71'],
    ]);
  });

  test('sale journal: refund uses the credit-note internal type', () => {
    expect(
      latamDocumentsDomain({ ...purchase, journalType: 'sale', moveType: 'out_refund' }),
    ).toEqual([
      ['country_id.code', '=', 'CL'],
      ['internal_type', '=', 'credit_note'],
    ]);
  });

  test('sale journal: a non-invoice move gets only the country leaf', () => {
    expect(latamDocumentsDomain({ ...purchase, journalType: 'sale', moveType: 'entry' })).toEqual([
      ['country_id.code', '=', 'CL'],
    ]);
  });

  test('delegates to the base module outside a CL fiscal country or without documents', () => {
    expect(latamDocumentsDomain({ ...purchase, companyFiscalCountryCode: 'PE' })).toBeNull();
    expect(latamDocumentsDomain({ ...purchase, useDocuments: false })).toBeNull();
  });
});
