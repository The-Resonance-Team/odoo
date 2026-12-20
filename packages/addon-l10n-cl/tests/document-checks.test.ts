import { describe, expect, test } from 'bun:test';

import {
  documentNumberNumericError,
  documentTypePostError,
  type ClPostCheckInput,
} from '@odoo/addon-l10n-cl';

const base: ClPostCheckInput = {
  companyFiscalCountryCode: 'CL',
  journalType: 'purchase',
  useDocuments: true,
  partnerTaxpayerType: '1',
  partnerVat: '76201224-3',
  partnerCountryCode: 'CL',
  documentTypeCode: '33',
  hasReferenceIds: false,
  referenceDocTypeCodes: [],
};

describe('_check_document_types_post (account_move.py:68-112)', () => {
  test('only CL fiscal companies with sale or purchase journals are checked', () => {
    expect(documentTypePostError(base)).toBeNull();
    expect(
      documentTypePostError({ ...base, companyFiscalCountryCode: 'PE', partnerTaxpayerType: null }),
    ).toBeNull();
    expect(
      documentTypePostError({ ...base, journalType: 'general', partnerTaxpayerType: null }),
    ).toBeNull();
  });

  test('missing taxpayer type raises the customer message first', () => {
    const error = documentTypePostError({ ...base, partnerTaxpayerType: null });
    expect(error?.code).toBe('customer_taxpayer_required');
    expect(error?.message).toBe(
      'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this customer',
    );
  });

  test('exempt receipt codes need no taxpayer type', () => {
    expect(
      documentTypePostError({
        ...base,
        partnerTaxpayerType: null,
        partnerVat: null,
        documentTypeCode: '39',
      }),
    ).toBeNull();
  });

  test('DIN is reserved to the TGR RUT', () => {
    expect(
      documentTypePostError({ ...base, partnerVat: '12345678-5', documentTypeCode: '914' })?.code,
    ).toBe('din_only_for_tgr');
    expect(
      documentTypePostError({ ...base, partnerVat: '60805000-0', documentTypeCode: '914' }),
    ).toBeNull();
  });

  test('a fee issuer needs a fee document', () => {
    expect(documentTypePostError({ ...base, partnerTaxpayerType: '2' })?.code).toBe(
      'supplier_taxpayer_type',
    );
    expect(
      documentTypePostError({ ...base, partnerTaxpayerType: '2', documentTypeCode: '70' }),
    ).toBeNull();
  });

  test('VAT-affected and end-consumer suppliers cannot issue fee or import documents', () => {
    expect(documentTypePostError({ ...base, documentTypeCode: '70' })?.code).toBe(
      'supplier_not_entitled_fees',
    );
    expect(documentTypePostError({ ...base, documentTypeCode: '71' })?.code).toBe(
      'supplier_not_entitled_fees',
    );
    expect(
      documentTypePostError({ ...base, partnerTaxpayerType: '3', documentTypeCode: '110' })?.code,
    ).toBe('supplier_not_entitled_imports');
  });

  test('foreign suppliers need a journal without documents (code 46)', () => {
    const foreign = { ...base, partnerTaxpayerType: '4', partnerCountryCode: 'PE' };
    expect(documentTypePostError(foreign)?.code).toBe(
      'foreign_supplier_needs_documentless_journal',
    );
    expect(documentTypePostError({ ...foreign, documentTypeCode: '46' })).toBeNull();
  });

  test('a foreign credit note with a code-46 reference is exempt', () => {
    const credit = {
      ...base,
      partnerTaxpayerType: '4',
      partnerCountryCode: 'PE',
      documentTypeCode: '61',
    };
    expect(
      documentTypePostError({ ...credit, hasReferenceIds: true, referenceDocTypeCodes: ['46'] }),
    ).toBeNull();
    expect(documentTypePostError(credit)?.code).toBe('foreign_supplier_needs_documentless_journal');
  });

  test('sale journal: foreign customers need export documents or end-consumer receipts', () => {
    const sale = { ...base, journalType: 'sale', partnerCountryCode: 'PE' };
    expect(
      documentTypePostError({ ...sale, partnerTaxpayerType: '4', documentTypeCode: '110' }),
    ).toBeNull();
    expect(
      documentTypePostError({ ...sale, partnerTaxpayerType: '3', documentTypeCode: '39' }),
    ).toBeNull();
    expect(
      documentTypePostError({ ...sale, partnerTaxpayerType: '4', documentTypeCode: '33' })?.code,
    ).toBe('foreign_customer_document_type');
  });
});

describe('_check_l10n_latam_document_number_is_numeric (account_move.py:19-29)', () => {
  const numberBase = { companyCountryCode: 'CL', useDocuments: true, documentNumber: '000123' };

  test('a CL company using documents accepts digits only', () => {
    expect(documentNumberNumericError(numberBase)).toBeNull();
    expect(documentNumberNumericError({ ...numberBase, documentNumber: 'ABC123' })).toBe(
      'The DTE document number (folio) must contain only digits.',
    );
  });

  test('empty numbers, non-CL companies and documentless journals skip the check', () => {
    expect(documentNumberNumericError({ ...numberBase, documentNumber: null })).toBeNull();
    expect(
      documentNumberNumericError({
        ...numberBase,
        documentNumber: 'ABC',
        companyCountryCode: 'PE',
      }),
    ).toBeNull();
    expect(
      documentNumberNumericError({ ...numberBase, documentNumber: 'ABC', useDocuments: false }),
    ).toBeNull();
  });
});
