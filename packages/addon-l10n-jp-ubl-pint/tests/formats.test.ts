import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getPeppolFormats,
  getSuggestedUblCiiEdiFormat,
} from '@odoo/addon-account-edi-ubl-cii';

import {
  PINT_JP_FORMAT_INFO,
  classifyPintJpImportFileType,
  exportJpDocumentNodeConstraints,
  getPintJpEdiBuilderFormat,
  getPintJpUblCiiFormatsInfo,
} from '../index';

// Source: odoo-old/addons/l10n_jp_ubl_pint/models/{res_partner,account_move}.py
// and account_edi_xml_pint_jp.py:86-91.

describe('JP PINT constraint filtering', () => {
  test('the two CEN-EN16931 VAT country-code constraints are dropped', () => {
    const constraints = {
      cen_en16931_supplier_vat_country_code: 'supplier',
      cen_en16931_customer_vat_country_code: 'customer',
      cen_en16931_item_name: 'item',
    };
    expect(exportJpDocumentNodeConstraints(constraints)).toEqual({
      cen_en16931_item_name: 'item',
    });
    expect(exportJpDocumentNodeConstraints({})).toEqual({});
  });
});

describe('JP PINT import identification', () => {
  test('the JP customization id wins over the generic classification', () => {
    expect(
      classifyPintJpImportFileType({
        isAttachedDocument: false,
        isCrossIndustryInvoice: false,
        customizationId: 'urn:peppol:pint:billing-1@jp-1',
      }),
    ).toBe('account.edi.xml.pint_jp');
  });

  test('other files fall back on the base UBL/CII classification', () => {
    expect(
      classifyPintJpImportFileType({ isAttachedDocument: true, isCrossIndustryInvoice: false }),
    ).toBe('account.edi.xml.ubl.attached_document');
    expect(
      classifyPintJpImportFileType({
        isAttachedDocument: false,
        isCrossIndustryInvoice: false,
        ublVersionId: '2.0',
      }),
    ).toBe('account.edi.xml.ubl_20');
  });
});

describe('JP PINT partner format', () => {
  test('pint_jp maps to its builder, other formats keep the base mapping', () => {
    expect(getPintJpEdiBuilderFormat('pint_jp')).toBe('account.edi.xml.pint_jp');
    expect(getPintJpEdiBuilderFormat('ubl_bis3')).toBe('account.edi.xml.ubl_bis3');
    expect(getPintJpEdiBuilderFormat('unknown')).toBeNull();
  });

  test('the JP entry extends the format info', () => {
    const info = getPintJpUblCiiFormatsInfo(DEFAULT_UBL_CII_FORMATS_INFO);
    expect(info.pint_jp).toEqual(PINT_JP_FORMAT_INFO);
    expect(info.ubl_bis3).toEqual(DEFAULT_UBL_CII_FORMATS_INFO.ubl_bis3);
    expect(getSuggestedUblCiiEdiFormat({ info, countryCode: 'JP' })).toBe('pint_jp');
    expect(getPeppolFormats(info)).toContain('pint_jp');
  });
});
