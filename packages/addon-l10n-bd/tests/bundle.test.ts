import { describe, expect, test } from 'bun:test';

import {
  BD_ACCOUNTS,
  BD_ACCOUNT_TAGS,
  BD_COUNTS,
  BD_DEPRECIATION_MODELS,
  BD_PROVENANCE,
  BD_TAXES,
  BD_TAX_GROUPS,
} from '@odoo/addon-l10n-bd';

describe('Bangladesh bundle (l10n_bd data/template)', () => {
  test('pins the row counts of every source CSV', () => {
    expect(BD_COUNTS).toEqual({
      accountRows: 164,
      groupAccountRows: 31,
      activeAccountRows: 133,
      taggedAccountRows: 52,
      accountsWithDepreciationModel: 6,
      taxGroupRows: 3,
      taxRows: 8,
      withholdingTaxRows: 2,
      repartitionRows: 32,
      depreciationModelRows: 4,
      accountTagRows: 3,
    });
  });

  test('records the pinned Odoo source', () => {
    expect(BD_PROVENANCE.module).toBe('l10n_bd');
    expect(BD_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(Object.values(BD_PROVENANCE.sources)).toContain(
      'addons/l10n_bd/data/template/account.account-bd.csv',
    );
  });

  test('account rows are unique, and group rows are the inactive parents', () => {
    expect(BD_ACCOUNTS).toHaveLength(164);
    expect(new Set(BD_ACCOUNTS.map((row) => row.xmlid)).size).toBe(164);
    for (const row of BD_ACCOUNTS) {
      if (row.xmlid.startsWith('l10n_bd_group_')) {
        expect(row.active).toBe(false);
        expect(row.code.length).toBeLessThanOrEqual(3);
      } else {
        expect(row.active).toBe(true);
        expect(row.code).toHaveLength(6);
      }
    }
  });

  test('every account reference resolves inside the bundle', () => {
    const accountXmlids = new Set(BD_ACCOUNTS.map((row) => row.xmlid));
    const tagXmlids = new Set(BD_ACCOUNT_TAGS.map((row) => row.xmlid));
    const modelXmlids = new Set(BD_DEPRECIATION_MODELS.map((row) => row.xmlid));
    for (const row of BD_ACCOUNTS) {
      if (row.parentXmlid !== null) expect(accountXmlids.has(row.parentXmlid)).toBe(true);
      if (row.depreciationModelXmlid !== null) {
        expect(modelXmlids.has(row.depreciationModelXmlid)).toBe(true);
      }
      for (const tag of row.tagXmlids) expect(tagXmlids.has(tag)).toBe(true);
    }
  });

  test('keeps the sample accounts with their Odoo values', () => {
    const byXmlid = new Map(BD_ACCOUNTS.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('l10n_bd_group_111')).toMatchObject({
      name: { en_US: 'Cash & Cash Equivalents' },
      code: '111',
      accountType: 'asset_current',
      active: false,
      parentXmlid: 'l10n_bd_group_11',
    });
    expect(byXmlid.get('l10n_bd_112100')).toMatchObject({
      name: { en_US: 'Account Receivable' },
      code: '112100',
      accountType: 'asset_receivable',
      reconcile: true,
      parentXmlid: 'l10n_bd_group_112',
    });
    expect(byXmlid.get('l10n_bd_121200')).toMatchObject({
      name: { en_US: 'Plant and Machinery' },
      accountType: 'asset_fixed',
      depreciationModelXmlid: 'asset_10_year_linear',
    });
  });

  test('account tags keep their module-qualified xmlids', () => {
    expect(BD_ACCOUNT_TAGS.map((row) => row.xmlid)).toEqual([
      'l10n_bd.account_tags_tax_c_exempt',
      'l10n_bd.account_tags_tax_c_cog',
      'l10n_bd.account_tags_tax_c_exp',
    ]);
    const referenced = new Set(BD_ACCOUNTS.flatMap((row) => row.tagXmlids));
    // The exempt tag is declared by the data file but no account uses it.
    expect(referenced.has('l10n_bd.account_tags_tax_c_exempt')).toBe(false);
    expect(referenced.has('l10n_bd.account_tags_tax_c_cog')).toBe(true);
    expect(referenced.has('l10n_bd.account_tags_tax_c_exp')).toBe(true);
  });

  test('depreciation models are the four linear models', () => {
    expect(BD_DEPRECIATION_MODELS).toEqual([
      {
        xmlid: 'asset_3_year_linear',
        method: 'linear',
        methodNumber: 3,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_5_year_linear',
        method: 'linear',
        methodNumber: 5,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_10_year_linear',
        method: 'linear',
        methodNumber: 10,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
      {
        xmlid: 'asset_20_year_linear',
        method: 'linear',
        methodNumber: 20,
        methodPeriod: 12,
        methodProgressFactor: null,
      },
    ]);
  });

  test('tax groups are the three BD groups', () => {
    expect(BD_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_bd_vat', name: { en_US: 'Value Added Tax' }, countryCode: 'BD' },
      { xmlid: 'tax_group_bd_tds', name: { en_US: 'Tax Deducted at Source' }, countryCode: 'BD' },
      { xmlid: 'tax_group_bd_vds', name: { en_US: 'VAT Deducted at Source' }, countryCode: 'BD' },
    ]);
  });

  test('tax rows keep their amounts, groups and four repartition lines', () => {
    expect(BD_TAXES).toHaveLength(8);
    const groupXmlids = new Set(BD_TAX_GROUPS.map((row) => row.xmlid));
    const accountXmlids = new Set(BD_ACCOUNTS.map((row) => row.xmlid));
    for (const tax of BD_TAXES) {
      expect(tax.repartitionLines).toHaveLength(4);
      expect(
        tax.repartitionLines.map((line) => `${line.documentType}/${line.repartitionType}`),
      ).toEqual(['invoice/base', 'invoice/tax', 'refund/base', 'refund/tax']);
      if (tax.taxGroupXmlid !== null) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('keeps the sample taxes with their Odoo values', () => {
    const byXmlid = new Map(BD_TAXES.map((row) => [row.xmlid, row]));
    expect(byXmlid.get('bd_sale_tax_vat_15')).toMatchObject({
      name: { en_US: 'VAT 15%' },
      typeTaxUse: 'sale',
      amount: '15.0',
      amountType: 'percent',
      description: { en_US: 'Standard Rated' },
      invoiceLabel: { en_US: '15%' },
      taxGroupXmlid: 'tax_group_bd_vat',
      isWithholdingTax: false,
    });
    expect(byXmlid.get('bd_sale_tax_vat_15')?.repartitionLines[1]).toEqual({
      repartitionType: 'tax',
      documentType: 'invoice',
      accountXmlid: 'l10n_bd_211040',
    });
    expect(byXmlid.get('bd_purchase_tax_vat_15')?.repartitionLines[1]?.accountXmlid).toBe(
      'l10n_bd_112400',
    );
    expect(byXmlid.get('bd_sale_tax_vds_15')).toMatchObject({
      amount: '-15.0',
      taxGroupXmlid: 'tax_group_bd_vds',
      isWithholdingTax: true,
    });
    expect(byXmlid.get('bd_sale_tax_tds_5')).toMatchObject({
      amount: '-5.0',
      taxGroupXmlid: 'tax_group_bd_tds',
      isWithholdingTax: true,
    });
  });
});
