import { describe, expect, test } from 'bun:test';

import {
  EC_ACCOUNTS,
  EC_BUNDLE_COUNTS,
  EC_DEPRECIATION_MODELS,
  EC_DOCUMENT_TYPES,
  EC_FISCAL_POSITIONS,
  EC_SRI_PAYMENTS,
  EC_TAXES,
  EC_TAX_GROUPS,
  EC_TAX_GROUP_TYPE_VALUES,
  EC_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-ec';

describe('l10n_ec deployment bundle', () => {
  test('row counts match the pinned Odoo sources', () => {
    expect(EC_ACCOUNTS).toHaveLength(614);
    expect(EC_TAXES).toHaveLength(182);
    expect(EC_TAX_GROUPS).toHaveLength(17);
    expect(EC_FISCAL_POSITIONS).toHaveLength(2);
    expect(EC_DEPRECIATION_MODELS).toHaveLength(7);
    expect(EC_DOCUMENT_TYPES).toHaveLength(37);
    expect(EC_SRI_PAYMENTS).toHaveLength(8);
    expect(EC_BUNDLE_COUNTS).toMatchObject({
      accounts: 614,
      taxes: 182,
      percentTaxes: 180,
      groupTaxes: 0,
      repartitionLines: 728,
      taxGroups: 17,
      documentTypes: 37,
      taxTagNames: 122,
      accountTaxLinks: 130,
      taxFiscalPositionLinks: 78,
    });
  });

  test('a chart account keeps the CSV values of Odoo', () => {
    const root = EC_ACCOUNTS.find((account) => account.xmlid === 'ec1');
    expect(root).toMatchObject({
      code: '1',
      name: { en_US: 'Active', es: 'Activo' },
      accountType: 'asset_non_current',
      active: false,
      parentXmlid: null,
    });
    const receivable = EC_ACCOUNTS.find((account) => account.xmlid === 'ec1102050103');
    expect(receivable?.code).toBe('1102050103');
    expect(receivable?.accountType).toBe('asset_receivable');
  });

  test('a tax keeps its group, ATS codes and repartition', () => {
    const tax = EC_TAXES.find((row) => row.xmlid === 'tax_vat_15_411_goods');
    expect(tax).toMatchObject({
      amount: '15',
      amountType: 'percent',
      typeTaxUse: 'sale',
      sequence: 5,
      taxGroupXmlid: 'tax_group_vat_15',
      codeBase: '411',
      codeApplied: '421',
      fiscalPositionXmlids: ['fp_local'],
      active: true,
    });
    expect(tax?.repartitionLines).toHaveLength(4);
    expect(tax?.repartitionLines[0]?.tagNames).toEqual(['401 (Reporte 104)', '411 (Reporte 104)']);
    expect(tax?.repartitionLines[1]).toMatchObject({
      repartitionType: 'tax',
      documentType: 'invoice',
      factorPercent: '100',
      accountXmlid: 'ec_sale_vat',
    });
  });

  test('tax groups carry the EC type and country', () => {
    const group = EC_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_vat_15');
    expect(group).toMatchObject({
      name: { en_US: 'VAT 15%', es: 'IVA 15%' },
      type: 'vat15',
      sequence: 25,
      countryCode: 'EC',
    });
    for (const row of EC_TAX_GROUPS) expect(row.countryCode).toBe('EC');
    expect(EC_TAX_GROUP_TYPE_VALUES).toHaveLength(17);
  });

  test('document types keep the SRI codes and format flag', () => {
    const invoice = EC_DOCUMENT_TYPES.find((row) => row.xmlid === 'ec_dt_01');
    expect(invoice).toMatchObject({
      code: '01',
      internalType: 'invoice',
      docCodePrefix: 'Fact',
      checkFormat: true,
      active: true,
      countryCode: 'EC',
      name: { en_US: 'Invoice', es_419: 'Factura' },
    });
    expect(EC_DOCUMENT_TYPES.find((row) => row.xmlid === 'ec_dt_07')?.internalType).toBe(
      'withhold',
    );
    for (const row of EC_DOCUMENT_TYPES) expect(row.countryCode).toBe('EC');
  });

  test('small master data keeps the CSV rows', () => {
    expect(EC_SRI_PAYMENTS[0]).toEqual({
      xmlid: 'P1',
      sequence: 10,
      code: '01',
      name: 'No use of the financial system',
      active: true,
    });
    expect(EC_FISCAL_POSITIONS[0]).toMatchObject({
      xmlid: 'fp_local',
      sequence: 10,
      autoApply: true,
      countryCode: 'EC',
    });
    expect(EC_FISCAL_POSITIONS[1]).toMatchObject({ xmlid: 'fp_foreign', countryCode: null });
    expect(EC_DEPRECIATION_MODELS.find((row) => row.xmlid === 'asset_3_year_linear')).toEqual({
      xmlid: 'asset_3_year_linear',
      method: 'linear',
      methodNumber: 3,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
  });

  test('every cross-reference inside the bundle resolves', () => {
    const accountXmlids = new Set(EC_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(EC_TAXES.map((row) => row.xmlid));
    const groupXmlids = new Set(EC_TAX_GROUPS.map((row) => row.xmlid));
    const fpXmlids = new Set(EC_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const account of EC_ACCOUNTS) {
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
      for (const xmlid of account.taxXmlids) expect(taxXmlids.has(xmlid)).toBe(true);
    }
    for (const tax of EC_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const xmlid of tax.fiscalPositionXmlids) expect(fpXmlids.has(xmlid)).toBe(true);
      for (const xmlid of tax.originalTaxXmlids) expect(taxXmlids.has(xmlid)).toBe(true);
    }
    expect(EC_TAX_TAG_NAMES).toHaveLength(122);
  });
});
