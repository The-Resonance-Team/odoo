import { describe, expect, test } from 'bun:test';

import {
  ADD_INFO_07,
  ADD_INFO_08,
  BUYER_DOCUMENT_TYPES,
  COUNTRY_CODE_MAP,
  DEFAULT_BUYER_DOCUMENT_TYPE,
  DEFAULT_PRODUCT_CODE,
  DEFAULT_TRANSACTION_CODE,
  DEFAULT_UOM_CODE,
  FACILITY_INFO_07,
  FACILITY_INFO_08,
  TAX_GROUP,
  TAX_TRANSACTION_CODE,
  UOM_CODES,
  buyerCountryCode,
  buyerDocumentToXml,
  computePartnerIsCompany,
  defaultProductCode,
  defaultProductCodeXmlid,
  efakturUomCode,
  productCodeDisplayName,
  productCodeSearchDomain,
  tkuBranch,
  uomCodeDisplayName,
  addInfoFromFacilityInfo,
  facilityInfoFromAddInfo,
} from '@odoo/addon-l10n-id-efaktur-coretax';

describe('Coretax reference data', () => {
  test('transaction codes are the ten Odoo selections in order', () => {
    expect(TAX_TRANSACTION_CODE.map((entry) => entry.value)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
      '07',
      '08',
      '09',
      '10',
    ]);
    expect(TAX_TRANSACTION_CODE[3].label).toBe('04 Other Value of VAT Imposition Base');
    expect(DEFAULT_TRANSACTION_CODE).toBe('04');
  });

  test('buyer document types have the TIN default', () => {
    expect(BUYER_DOCUMENT_TYPES.map((entry) => entry.value)).toEqual([
      'TIN',
      'NIK',
      'Passport',
      'Other',
    ]);
    expect(BUYER_DOCUMENT_TYPES[3].label).toBe('Others');
    expect(DEFAULT_BUYER_DOCUMENT_TYPE).toBe('TIN');
  });

  test('the 07 and 08 selection lists have Odoo lengths and first values', () => {
    expect(ADD_INFO_07).toHaveLength(31);
    expect(FACILITY_INFO_07).toHaveLength(31);
    expect(ADD_INFO_08).toHaveLength(10);
    expect(FACILITY_INFO_08).toHaveLength(10);
    expect(ADD_INFO_07[0].value).toBe('TD.00501');
    expect(ADD_INFO_07[30].value).toBe('TD.00531');
    expect(FACILITY_INFO_07[0].value).toBe('TD.01101');
    expect(ADD_INFO_08[9].value).toBe('TD.00510');
    expect(FACILITY_INFO_08[9].value).toBe('TD.01110');
  });

  test('add-info and facility stamp mirror each other for codes 07 and 08', () => {
    // Vectors from test_l10n_id_efaktur_coretax.py:test_efaktur_change_facility_add_info.
    expect(facilityInfoFromAddInfo('07', 'TD.00504')).toBe('TD.01104');
    expect(addInfoFromFacilityInfo('07', 'TD.01110')).toBe('TD.00510');
    expect(facilityInfoFromAddInfo('08', 'TD.00508')).toBe('TD.01108');
    expect(addInfoFromFacilityInfo('08', 'TD.01102')).toBe('TD.00502');
    // Other codes and empty sources leave the field unchanged.
    expect(facilityInfoFromAddInfo('04', 'TD.00504')).toBeNull();
    expect(addInfoFromFacilityInfo(null, 'TD.01102')).toBeNull();
    expect(facilityInfoFromAddInfo('07', '')).toBeNull();
    expect(addInfoFromFacilityInfo('07', null)).toBeNull();
  });

  test('buyer document types map to the DJP XML values', () => {
    expect(buyerDocumentToXml('TIN')).toBe('TIN');
    expect(buyerDocumentToXml('NIK')).toBe('National ID');
    expect(buyerDocumentToXml('Passport')).toBe('Passport');
    expect(buyerDocumentToXml('Other')).toBe('Other ID');
    expect(buyerDocumentToXml('Unknown')).toBe('Unknown');
    expect(buyerDocumentToXml(null)).toBeNull();
  });

  test('buyer country maps alpha-2 to alpha-3 and misses to undefined', () => {
    // The Odoo table has 250 entries; the port is checked key-for-key against it.
    expect(Object.keys(COUNTRY_CODE_MAP)).toHaveLength(250);
    expect(COUNTRY_CODE_MAP.ID).toBe('IDN');
    expect(COUNTRY_CODE_MAP.VN).toBe('VNM');
    expect(COUNTRY_CODE_MAP.US).toBe('USA');
    expect(buyerCountryCode('ID')).toBe('IDN');
    expect(buyerCountryCode('ZZ')).toBeUndefined();
    expect(buyerCountryCode(null)).toBeUndefined();
  });

  test('TKU branch falls back to 000000 and is stripped', () => {
    expect(tkuBranch(null)).toBe('000000');
    expect(tkuBranch('')).toBe('000000');
    expect(tkuBranch('   ')).toBe('000000');
    expect(tkuBranch(' 123456 ')).toBe('123456');
    expect(tkuBranch('000000')).toBe('000000');
  });

  test('is_company follows the Indonesian branch rules', () => {
    // Vectors from test_l10n_id_is_company.py: parent companies by VAT.
    expect(
      computePartnerIsCompany({
        countryCode: 'ID',
        vat: '1000000000014256',
        tku: null,
        isCommercialPartner: true,
      }),
    ).toBe(true);
    expect(
      computePartnerIsCompany({
        countryCode: 'ID',
        vat: '0864099064063000',
        tku: null,
        isCommercialPartner: true,
      }),
    ).toBe(true);
    // Parent individual: VAT starts with 3.
    expect(
      computePartnerIsCompany({
        countryCode: 'ID',
        vat: '3273061809970002',
        tku: '000000',
        isCommercialPartner: true,
      }),
    ).toBe(false);
    // Branch with a non-zero TKU.
    expect(
      computePartnerIsCompany({
        countryCode: 'ID',
        vat: null,
        tku: '123456',
        isCommercialPartner: false,
      }),
    ).toBe(true);
    // Child contact with no TKU.
    expect(
      computePartnerIsCompany({
        countryCode: 'ID',
        vat: null,
        tku: null,
        isCommercialPartner: false,
      }),
    ).toBe(false);
    // Non-Indonesian partners defer to the base compute.
    expect(
      computePartnerIsCompany({
        countryCode: 'VN',
        vat: '0',
        tku: null,
        isCommercialPartner: true,
      }),
    ).toBeNull();
  });

  test('product and UoM defaults resolve like the ORM data', () => {
    expect(DEFAULT_PRODUCT_CODE).toBe('000000');
    expect(DEFAULT_UOM_CODE).toBe('UM.0018');
    expect(defaultProductCode('consu')).toBe('000000');
    expect(defaultProductCode('service')).toBe('000000');
    expect(defaultProductCodeXmlid('consu')).toBe(
      'l10n_id_efaktur_coretax.product_code_000000_goods',
    );
    expect(defaultProductCodeXmlid('service')).toBe(
      'l10n_id_efaktur_coretax.product_code_000000_service',
    );
    expect(efakturUomCode('uom.product_uom_unit')).toBe('UM.0018');
    expect(efakturUomCode('uom.product_uom_kgm')).toBe('UM.0003');
    expect(efakturUomCode('uom.product_uom_hour')).toBe('UM.0027');
    expect(efakturUomCode('uom.unknown')).toBeUndefined();
    expect(UOM_CODES).toHaveLength(39);
  });

  test('display names and the display-name search split', () => {
    expect(productCodeDisplayName('000000', 'Barang')).toBe('000000 - Barang');
    expect(uomCodeDisplayName('Unit', 'UM.0018')).toBe('Unit (UM.0018)');
    expect(productCodeSearchDomain('ilike', '000000 - Barang')).toEqual([
      ['code', 'ilike', '000000'],
      ['description', 'ilike', 'Barang'],
    ]);
    expect(productCodeSearchDomain('ilike', 'Barang')).toBeUndefined();
    // A value with two separators does not reverse either.
    expect(productCodeSearchDomain('=', 'a - b - c')).toBeUndefined();
  });

  test('tax group ids match the chart template xmlids', () => {
    expect(TAX_GROUP.nonLuxuryGoods).toBe('l10n_id_tax_group_non_luxury_goods');
    expect(TAX_GROUP.luxuryGoods).toBe('l10n_id_tax_group_luxury_goods');
    expect(TAX_GROUP.zeroRated).toBe('l10n_id_tax_group_0');
    expect(TAX_GROUP.exempt).toBe('l10n_id_tax_group_exempt');
    expect(TAX_GROUP.stlg).toBe('l10n_id_tax_group_stlg');
    expect(TAX_GROUP.vatCollector).toBe('l10n_id_tax_group_vat_collector');
    expect(TAX_GROUP.default).toBe('default_tax_group');
  });
});
