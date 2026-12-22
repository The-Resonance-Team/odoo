import { describe, expect, test } from 'bun:test';

import {
  SA_ACCOUNTS,
  SA_CHART_DATA,
  SA_COUNTRIES,
  SA_DEPRECIATION_MODELS,
  SA_FISCAL_POSITIONS,
  SA_PAPERFORMATS,
  SA_TAXES,
  SA_TAX_GROUPS,
  saTaxTagNames,
} from '@odoo/addon-l10n-sa';

// Transcribed from odoo-old/addons/l10n_sa/data/template/*.csv and the two data
// XML files (Odoo 20 @ 67611077d3ee).
const tax = (xmlid: string) => {
  const row = SA_TAXES.find((t) => t.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};
const account = (xmlid: string) => {
  const row = SA_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
};

describe('SA chart and tax bundle (l10n_sa data/template)', () => {
  test('pins the source counts', () => {
    expect(SA_CHART_DATA.counts).toEqual({
      accountRows: 244,
      taxGroups: 5,
      fiscalPositions: 2,
      depreciationModels: 5,
      taxes: 38,
      percentTaxes: 29,
      groupTaxes: 0,
      repartitionLines: 170,
      tagNames: 46,
      fiscalPositionLinks: 43,
    });
    expect(SA_ACCOUNTS).toHaveLength(244);
    expect(SA_TAXES).toHaveLength(38);
    expect(SA_TAX_GROUPS).toHaveLength(5);
    expect(SA_FISCAL_POSITIONS).toHaveLength(2);
    expect(SA_DEPRECIATION_MODELS).toHaveLength(5);
  });

  test('tax groups all declare Saudi Arabia', () => {
    expect(SA_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'sa_tax_group_taxes_vat',
      'sa_tax_group_taxes_withholding_5',
      'sa_tax_group_taxes_withholding_15',
      'sa_tax_group_taxes_withholding_20',
      'sa_tax_group_taxes_import_15',
    ]);
    for (const group of SA_TAX_GROUPS) {
      expect(group.countryXmlid).toBe('base.sa');
      expect(group.countryCode).toBe('SA');
    }
  });

  test('fiscal positions keep their names, sequences and country', () => {
    expect(SA_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'l10n_sa_account_fiscal_position_ksa',
        name: { en_US: 'Saudi Arabia' },
        autoApply: true,
        sequence: 16,
        countryXmlid: 'base.sa',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'l10n_sa_account_fiscal_position_gcc',
        name: { en_US: 'Non-Saudi Arabia' },
        autoApply: true,
        sequence: 26,
        countryXmlid: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('the 15% sale tax carries its four repartition lines and tags', () => {
    const row = tax('sa_sales_tax_15');
    expect(row.name).toEqual({ en_US: '15%' });
    expect(row.amount).toBe('15.0');
    expect(row.amountType).toBe('percent');
    expect(row.typeTaxUse).toBe('sale');
    expect(row.invoiceLabel).toEqual({ en_US: '15%' });
    expect(row.taxGroupXmlid).toBe('sa_tax_group_taxes_vat');
    expect(row.fiscalPositionXmlids).toEqual(['l10n_sa_account_fiscal_position_ksa']);
    expect(
      row.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.tagNames,
        line.accountXmlid,
      ]),
    ).toEqual([
      ['base', 'invoice', ['1(B)'], null],
      ['tax', 'invoice', ['1(T)'], 'sa_account_201017'],
      ['base', 'refund', ['1(B)'], null],
      ['tax', 'refund', ['1(T)'], 'sa_account_201017'],
    ]);
  });

  test('the withholding tax keeps its division, payment basis and -100% lines', () => {
    const row = tax('sa_withholding_tax_5_rental');
    expect(row.amountType).toBe('division');
    expect(row.amount).toBe('5.0');
    expect(row.taxExigibility).toBe('on_payment');
    expect(row.cashBasisTransitionAccountXmlid).toBe('sa_account_201035');
    expect(row.taxScope).toBe('service');
    expect(row.repartitionLines).toHaveLength(6);
    expect(row.repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '100',
      '-100',
      '100',
      '100',
      '-100',
    ]);
    expect(row.repartitionLines[2]?.accountXmlid).toBe('sa_account_201020');
  });

  test('the reverse-charge tax keeps both tax lines', () => {
    const row = tax('sa_rcp_tax_15');
    expect(row.fiscalPositionXmlids).toEqual(['l10n_sa_account_fiscal_position_gcc']);
    expect(
      row.repartitionLines
        .filter((line) => line.documentType === 'invoice')
        .map((line) => [line.tagNames, line.accountXmlid, line.factorPercent]),
    ).toEqual([
      [['9(B)'], null, '100'],
      [['9(T)'], 'sa_account_104043', '100'],
      [['9(T)'], 'sa_account_201017', '-100'],
    ]);
  });

  test('an account keeps its code, type, Arabic name and parent', () => {
    expect(account('sa_account_102011')).toMatchObject({
      code: '150100',
      accountType: 'asset_receivable',
      reconcile: true,
      parentXmlid: 'sa_account_150000',
      name: { en_US: 'Accounts Receivable', ar: 'الحسابات المستحقة' },
    });
    expect(account('sa_account_100000').active).toBe(false);
    expect(account('sa_account_131100').code).toBe('120100');
  });

  test('depreciation models keep Odoo method values', () => {
    expect(
      SA_DEPRECIATION_MODELS.map((model) => [
        model.xmlid,
        model.method,
        model.methodNumber,
        model.methodPeriod,
      ]),
    ).toEqual([
      ['asset_no_depreciation', 'no_depreciation', 0, 12],
      ['asset_3_year_linear', 'linear', 3, 12],
      ['asset_5_year_linear', 'linear', 5, 12],
      ['asset_10_year_linear', 'linear', 10, 12],
      ['asset_30_year_linear', 'linear', 30, 12],
    ]);
  });

  test('country VAT label and A4 paperformat come from the data files', () => {
    expect(SA_COUNTRIES).toEqual([
      { xmlid: 'base.sa', code: 'SA', vatLabel: { en_US: 'VAT Number' } },
    ]);
    expect(SA_PAPERFORMATS).toEqual([
      {
        xmlid: 'l10n_sa.paperformat_l10n_sa_a4',
        name: 'Saudi Arabia A4',
        orientation: 'Portrait',
        marginBottom: 32,
        headerSpacing: 65,
        marginTop: 65,
        marginLeft: 0,
        marginRight: 0,
      },
    ]);
  });

  test('the distinct tax tag names are sorted', () => {
    const names = saTaxTagNames();
    expect(names).toEqual([...names].sort());
    expect(names).toHaveLength(46);
    expect(names).toContain('1(B)');
    expect(names).toContain('1(B)_W_G');
    expect(names).toContain('8(T)_W_D');
  });
});
