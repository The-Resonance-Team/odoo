import { describe, expect, test } from 'bun:test';

import { checkDocumentTypesPost, SII_VAT } from '@odoo/addon-l10n-cl';

describe('checkDocumentTypesPost (account_move.py:68-112)', () => {
  const valid = {
    companyFiscalCountryCode: 'CL',
    journalType: 'purchase',
    useDocuments: true,
    partnerTaxpayerType: '1',
    partnerVat: '76201224-3',
    partnerCountryCode: 'CL',
    documentTypeCode: '46',
  };

  test('only checks CL companies on sale/purchase journals', () => {
    expect(checkDocumentTypesPost({ ...valid, companyFiscalCountryCode: 'AR' })).toBeNull();
    expect(checkDocumentTypesPost({ ...valid, journalType: 'general' })).toBeNull();
  });

  test('the foreign-fees credit note with a 46 reference is exempt from every check', () => {
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: '4',
        partnerCountryCode: 'AR',
        documentTypeCode: '61',
        referenceDocTypeCodes: ['46'],
      }),
    ).toBeNull();
    // Without the reference field the exemption does not apply and the
    // foreign-supplier purchase rule fires.
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: '4',
        partnerCountryCode: 'AR',
        documentTypeCode: '61',
        referenceDocTypeCodes: null,
      }),
    ).toBe('You need a journal without the use of documents for foreign suppliers');
  });

  test('tax payer type and vat are mandatory for CL partners', () => {
    expect(
      checkDocumentTypesPost({
        ...valid,
        journalType: 'sale',
        partnerTaxpayerType: null,
        partnerVat: null,
        documentTypeCode: '33',
      }),
    ).toBe(
      'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this customer',
    );
    // The customer-worded check runs for purchase journals too (account_move.py:85-91),
    // before the purchase branch; the supplier message needs an unset document type.
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: null,
        partnerVat: null,
        documentTypeCode: '33',
      }),
    ).toBe(
      'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this customer',
    );
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: null,
        partnerVat: null,
        documentTypeCode: null,
      }),
    ).toBe(
      'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this supplier',
    );
    // 35/38/39/41 are exempt from the mandatory check.
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: null,
        partnerVat: null,
        documentTypeCode: '39',
      }),
    ).toBeNull();
  });

  test('sale documents for foreign customers must be export or receipt types', () => {
    const foreignSale = {
      ...valid,
      journalType: 'sale',
      partnerCountryCode: 'AR',
    };
    expect(
      checkDocumentTypesPost({
        ...foreignSale,
        partnerTaxpayerType: '4',
        documentTypeCode: '110',
      }),
    ).toBeNull();
    expect(
      checkDocumentTypesPost({
        ...foreignSale,
        partnerTaxpayerType: '3',
        documentTypeCode: '39',
      }),
    ).toBeNull();
    expect(
      checkDocumentTypesPost({
        ...foreignSale,
        partnerTaxpayerType: '4',
        documentTypeCode: '33',
      }),
    ).toBe(
      'Document types for foreign customers must be export type (codes 110, 111 or 112) or you should define the customer as an end consumer and use receipts (codes 39 or 41)',
    );
  });

  test('the DIN document requires the SII RUT', () => {
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerVat: '76201224-3',
        documentTypeCode: '914',
      }),
    ).toBe(
      'The DIN document is intended to be used only with RUT 60805000-0 (Tesorería General de La República)',
    );
    expect(
      checkDocumentTypesPost({ ...valid, partnerVat: SII_VAT, documentTypeCode: '914' }),
    ).toBeNull();
  });

  test('purchase taxpayer-type/document-type combinations', () => {
    expect(
      checkDocumentTypesPost({ ...valid, partnerTaxpayerType: '2', documentTypeCode: '33' }),
    ).toBe('The tax payer type of this supplier is incorrect for the selected type of document.');
    expect(
      checkDocumentTypesPost({ ...valid, partnerTaxpayerType: '2', documentTypeCode: '71' }),
    ).toBeNull();
    expect(
      checkDocumentTypesPost({ ...valid, partnerTaxpayerType: '1', documentTypeCode: '70' }),
    ).toBe('The tax payer type of this supplier is not entitled to deliver fees documents');
    expect(
      checkDocumentTypesPost({ ...valid, partnerTaxpayerType: '3', documentTypeCode: '111' }),
    ).toBe('The tax payer type of this supplier is not entitled to deliver imports documents');
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: '4',
        partnerCountryCode: 'AR',
        documentTypeCode: '33',
      }),
    ).toBe('You need a journal without the use of documents for foreign suppliers');
    expect(
      checkDocumentTypesPost({
        ...valid,
        partnerTaxpayerType: '4',
        partnerCountryCode: 'AR',
        documentTypeCode: '46',
      }),
    ).toBeNull();
  });

  test('the sale branches only apply when the journal uses documents', () => {
    expect(
      checkDocumentTypesPost({
        ...valid,
        journalType: 'sale',
        useDocuments: false,
        partnerCountryCode: 'AR',
        partnerTaxpayerType: '4',
        documentTypeCode: '33',
      }),
    ).toBeNull();
  });
});
