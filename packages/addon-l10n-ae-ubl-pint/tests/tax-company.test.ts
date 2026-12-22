import { describe, expect, test } from 'bun:test';

import {
  AE_EXEMPTION_REASON_CODES,
  AE_PINT_DOCUMENT_TYPES,
  AE_TAX_CATEGORY_CODES,
  addAePintDocumentTypes,
  getAeAvailableTaxCategoryCodes,
  getAeAvailableTaxExemptionReasonCodes,
  pintAeExportInvoiceFilename,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/
// account_tax.py, res_company.py and account_edi_xml_pint_ae.py
// (Odoo 20 @ 67611077d3ee).

describe('available tax codes (account_tax.py:27-36)', () => {
  const baseCategories = ['S', 'Z'];
  const baseReasons = ['VATEX-EU-132'];

  test('an AE tax offers the aligned UNCL5305 categories', () => {
    expect(getAeAvailableTaxCategoryCodes('AE', baseCategories)).toEqual(AE_TAX_CATEGORY_CODES);
    expect(AE_TAX_CATEGORY_CODES).toEqual(['S', 'E', 'O', 'AE', 'Z', 'N']);
  });

  test('another country keeps the parent selection', () => {
    expect(getAeAvailableTaxCategoryCodes('SA', baseCategories)).toEqual(baseCategories);
    expect(getAeAvailableTaxCategoryCodes(null, baseCategories)).toEqual(baseCategories);
  });

  test('an AE tax offers the four AE exemption reasons', () => {
    expect(getAeAvailableTaxExemptionReasonCodes('AE', baseReasons)).toEqual([
      'DL8.46.1',
      'DL8.46.2',
      'DL8.46.3',
      'DL8.46.4',
    ]);
    expect(AE_EXEMPTION_REASON_CODES.map(([code]) => code)).toEqual([
      'DL8.46.1',
      'DL8.46.2',
      'DL8.46.3',
      'DL8.46.4',
    ]);
  });

  test('another country keeps the parent exemption reasons', () => {
    expect(getAeAvailableTaxExemptionReasonCodes('SA', baseReasons)).toEqual(baseReasons);
  });
});

describe('Peppol document types (res_company.py:12-38)', () => {
  test('the eight PINT AE document types are registered', () => {
    const documentTypes = addAePintDocumentTypes({});
    expect(Object.keys(documentTypes)).toEqual(['l10n_ae_ubl_pint']);
    expect(Object.keys(documentTypes.l10n_ae_ubl_pint)).toHaveLength(8);
    expect(documentTypes.l10n_ae_ubl_pint).toEqual(AE_PINT_DOCUMENT_TYPES);
    expect(
      documentTypes.l10n_ae_ubl_pint[
        'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:billing-1@ae-1::2.1'
      ],
    ).toBe('PINT AE UBL Invoice');
    expect(
      documentTypes.l10n_ae_ubl_pint[
        'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:selfbilling-1@ae-1*::2.1'
      ],
    ).toBe('PINT AE UBL Self-Billing CreditNote (Wildcard)');
  });

  test('the other modules are kept and the input is not mutated', () => {
    const input = { account_peppol: { a: 'A' } };
    expect(addAePintDocumentTypes(input)).toEqual({
      account_peppol: { a: 'A' },
      l10n_ae_ubl_pint: AE_PINT_DOCUMENT_TYPES,
    });
    expect(input).toEqual({ account_peppol: { a: 'A' } });
  });
});

describe('export filename (account_edi_xml_pint_ae.py:29-31)', () => {
  test('slashes are replaced and the format suffixed', () => {
    expect(pintAeExportInvoiceFilename('INV/2025/00001')).toBe('INV_2025_00001_pint_ae.xml');
    expect(pintAeExportInvoiceFilename('INV-1')).toBe('INV-1_pint_ae.xml');
  });
});
