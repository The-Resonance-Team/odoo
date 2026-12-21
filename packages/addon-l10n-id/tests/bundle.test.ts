import { describe, expect, test } from 'bun:test';

import {
  ID_ACCOUNTS,
  ID_ACCOUNT_BY_XMLID,
  ID_BUNDLE_COUNTS,
  ID_DEPRECIATION_MODELS,
  ID_FISCAL_POSITIONS,
  ID_TAXES,
  ID_TAX_BY_XMLID,
  ID_TAX_GROUPS,
} from '@odoo/addon-l10n-id';

describe('l10n_id deployment bundle', () => {
  test('pins the template row counts', () => {
    expect(ID_BUNDLE_COUNTS).toEqual({
      accounts: 200,
      taxGroups: 7,
      fiscalPositions: 3,
      depreciationModels: 6,
      taxes: 21,
      percentTaxes: 18,
      groupTaxes: 3,
      repartitionLines: 72,
      repartitionTaxAccountLinks: 36,
      accountTaxLinks: 17,
      accountDepreciationLinks: 16,
      fiscalPositionLinks: 19,
      childrenTaxLinks: 6,
      originalTaxLinks: 5,
    });
    expect(ID_ACCOUNTS).toHaveLength(200);
    expect(ID_TAX_GROUPS).toHaveLength(7);
    expect(ID_FISCAL_POSITIONS).toHaveLength(3);
    expect(ID_DEPRECIATION_MODELS).toHaveLength(6);
    expect(ID_TAXES).toHaveLength(21);
  });

  test('keeps Odoo account values verbatim, including the 11210020 code', () => {
    // account.account-id.csv row l10n_id_11210020 carries code 21100013.
    expect(ID_ACCOUNT_BY_XMLID.get('l10n_id_11210020')).toMatchObject({
      xmlid: 'l10n_id_11210020',
      code: '21100013',
      name: { en_US: 'Employee Liabilities', id: 'Kewajiban Karyawan' },
      accountType: 'liability_current',
      reconcile: true,
      nonTrade: null,
    });
    expect(ID_ACCOUNT_BY_XMLID.get('l10n_id_11210012')).toMatchObject({
      code: '11210012',
      nonTrade: true,
      accountType: 'asset_receivable',
    });
    expect(ID_ACCOUNT_BY_XMLID.get('l10n_id_12210200')).toMatchObject({
      code: '12210200',
      accountType: 'asset_fixed',
      depreciationModelXmlid: 'asset_20_year_linear',
      taxXmlids: ['tax_PT4'],
      reconcile: false,
    });
    expect(ID_ACCOUNT_BY_XMLID.get('l10n_id_11110001')?.description).toEqual({
      en_US: 'Companys main cash on hand',
      id: 'Kas yang dimiliki perusahaan untuk operasi harian.',
    });
  });

  test('keeps the 12% non-luxury sale tax with its 11% amount and repartition', () => {
    const tax = ID_TAX_BY_XMLID.get('tax_ST4');
    expect(tax).toMatchObject({
      xmlid: 'tax_ST4',
      active: true,
      description: { en_US: 'Taxable Goods Other Than Luxury Goods' },
      isBaseAffected: true,
      invoiceLabel: { en_US: '12%' },
      typeTaxUse: 'sale',
      taxGroupXmlid: 'l10n_id_tax_group_non_luxury_goods',
      name: { en_US: '12% (Non-Luxury Good)' },
      amountType: 'percent',
      amount: '11.0',
      fiscalPositionXmlids: ['l10n_id_domestic_fiscal_position'],
      originalTaxXmlids: [],
      childrenTaxXmlids: [],
    });
    expect(tax?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: 'l10n_id_21221010',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: [],
        accountXmlid: 'l10n_id_21221010',
      },
    ]);
  });

  test('keeps export, group and archived tax semantics', () => {
    // tax_ST7 is the export tax: original_tax_ids names the zero-rated tax.
    expect(ID_TAX_BY_XMLID.get('tax_ST7')).toMatchObject({
      name: { en_US: '0% EXPORT' },
      amount: '0.0',
      taxGroupXmlid: 'l10n_id_tax_group_0',
      fiscalPositionXmlids: ['l10n_id_foreign_trade_fiscal_position'],
      originalTaxXmlids: ['tax_ST0'],
      childrenTaxXmlids: [],
    });
    // Group taxes carry children and no repartition lines of their own.
    expect(ID_TAX_BY_XMLID.get('tax_pemungut_ppn')).toMatchObject({
      amountType: 'group',
      amount: '100.0',
      childrenTaxXmlids: ['tax_ST4', 'tax_wapu'],
      originalTaxXmlids: ['tax_ST4'],
      repartitionLines: [],
    });
    expect(ID_TAX_BY_XMLID.get('tax_ST1')).toMatchObject({ active: false, amount: '11.0' });
    expect(ID_TAX_BY_XMLID.get('tax_PT1')).toMatchObject({ active: false, amount: '11.0' });
    expect(ID_TAX_BY_XMLID.get('tax_sltg_wapu')?.isBaseAffected).toBe(false);
    expect(ID_TAX_BY_XMLID.get('tax_luxury_sales')?.isBaseAffected).toBe(false);
    expect(ID_TAX_BY_XMLID.get('tax_ST4')?.isBaseAffected).toBe(true);
  });

  test('keeps translated tax-group names and the Indonesian country', () => {
    expect(ID_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'default_tax_group',
      'l10n_id_tax_group_luxury_goods',
      'l10n_id_tax_group_non_luxury_goods',
      'l10n_id_tax_group_0',
      'l10n_id_tax_group_exempt',
      'l10n_id_tax_group_stlg',
      'l10n_id_tax_group_vat_collector',
    ]);
    for (const group of ID_TAX_GROUPS) expect(group.countryXmlid).toBe('base.id');
    expect(ID_TAX_GROUPS[5]?.name).toEqual({
      en_US: 'SLTG',
      id: 'Pajak Barang Mewah',
    });
  });

  test('keeps fiscal positions and depreciation models', () => {
    expect(ID_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'l10n_id_domestic_fiscal_position',
        name: { en_US: 'Domestic' },
        autoApply: true,
        countryXmlid: 'base.id',
      },
      {
        xmlid: 'l10n_id_foreign_trade_fiscal_position',
        name: { en_US: 'Foreign Trade' },
        autoApply: true,
        countryXmlid: null,
      },
      {
        xmlid: 'l10n_id_pemungut_ppn',
        name: { en_US: 'Pemungut PPN' },
        autoApply: false,
        countryXmlid: null,
      },
    ]);
    expect(ID_DEPRECIATION_MODELS.map((model) => [model.xmlid, model.methodNumber])).toEqual([
      ['asset_no_depreciation', 0],
      ['asset_4_year_linear', 4],
      ['asset_8_year_linear', 8],
      ['asset_10_year_linear', 10],
      ['asset_16_year_linear', 16],
      ['asset_20_year_linear', 20],
    ]);
    for (const model of ID_DEPRECIATION_MODELS) {
      expect(model.methodPeriod).toBe(12);
      expect(model.methodProgressFactor).toBeNull();
    }
  });
});
