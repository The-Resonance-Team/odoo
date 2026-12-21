import { describe, expect, test } from 'bun:test';

import {
  LK_ACCOUNTS,
  LK_ACCOUNT_TAGS,
  LK_COUNTS,
  LK_DEPRECIATION_MODELS,
  LK_FISCAL_POSITIONS,
  LK_TAXES,
  LK_TAX_GROUPS,
  type LkTaxBundleRow,
} from '@odoo/addon-l10n-lk';

const xmlids = (rows: readonly { xmlid: string }[]): Set<string> =>
  new Set(rows.map((row) => row.xmlid));
const tax = (xmlid: string): LkTaxBundleRow => {
  const found = LK_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('LK chart/tax bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins every generated count', () => {
    expect(LK_COUNTS).toEqual({
      accountRows: 145,
      taxGroups: 5,
      fiscalPositions: 2,
      taxes: 57,
      percentTaxes: 57,
      groupTaxes: 0,
      repartitionLines: 236,
      tagNames: 149,
      fiscalPositionLinks: 79,
      depreciationModels: 9,
      accountTags: 3,
    });
    expect(LK_ACCOUNTS).toHaveLength(145);
    expect(LK_TAXES).toHaveLength(57);
    expect(LK_TAX_GROUPS).toHaveLength(5);
    expect(LK_FISCAL_POSITIONS).toHaveLength(2);
  });

  test('xmlids are unique in every collection', () => {
    for (const rows of [LK_ACCOUNTS, LK_TAXES, LK_TAX_GROUPS, LK_FISCAL_POSITIONS]) {
      expect(xmlids(rows).size).toBe(rows.length);
    }
  });

  test('accounts are six-digit codes with resolvable parents', () => {
    const accountXmlids = xmlids(LK_ACCOUNTS);
    for (const account of LK_ACCOUNTS) {
      expect(account.code).toMatch(/^\d{6}$/);
      if (account.parentXmlid !== null) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
      if (account.depreciationModelXmlid !== null) {
        expect(xmlids(LK_DEPRECIATION_MODELS).has(account.depreciationModelXmlid)).toBe(true);
      }
    }
    expect(LK_ACCOUNTS.find((account) => account.xmlid === 'l10n_lk_110000')).toMatchObject({
      code: '110000',
      parentXmlid: null,
      accountType: 'asset_cash',
      active: false,
    });
    expect(LK_ACCOUNTS.find((account) => account.xmlid === 'l10n_lk_120100')).toMatchObject({
      code: '120100',
      parentXmlid: 'l10n_lk_120000',
      accountType: 'asset_receivable',
      reconcile: true,
    });
  });

  test('tax groups, fiscal positions and their references resolve', () => {
    expect(
      LK_TAX_GROUPS.map((group) => [group.xmlid, group.name.en_US, group.countryCode]),
    ).toEqual([
      ['l10n_lk_tax_group_18', '18%', 'LK'],
      ['l10n_lk_tax_group_zero_rated', 'Zero-rated', 'LK'],
      ['l10n_lk_tax_group_exempt', 'Exempt', 'LK'],
      ['l10n_lk_tax_group_wht', 'WHT', 'LK'],
      ['l10n_lk_tax_group_ait', 'AIT', 'LK'],
    ]);
    expect(
      LK_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.countryCode,
        position.autoApply,
      ]),
    ).toEqual([
      ['l10n_lk_fiscal_position_domestic', 'LK', true],
      ['l10n_lk_fiscal_position_foreign_trade', null, true],
    ]);
    const groupXmlids = xmlids(LK_TAX_GROUPS);
    const taxXmlids = xmlids(LK_TAXES);
    const fpXmlids = xmlids(LK_FISCAL_POSITIONS);
    const accountXmlids = xmlids(LK_ACCOUNTS);
    for (const row of LK_TAXES) {
      if (row.taxGroupXmlid) expect(groupXmlids.has(row.taxGroupXmlid)).toBe(true);
      for (const fp of row.fiscalPositionXmlids) expect(fpXmlids.has(fp)).toBe(true);
      for (const original of row.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the 18% sale tax keeps its base and VAT_0 repartition', () => {
    const sale18 = tax('l10n_lk_tax_sale_18');
    expect(sale18).toMatchObject({
      amount: '18',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'l10n_lk_tax_group_18',
      countryCode: 'LK',
      active: true,
      isWithholdingTax: false,
      fiscalPositionXmlids: ['l10n_lk_fiscal_position_domestic'],
    });
    expect(sale18.repartitionLines).toEqual([
      {
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: ['VAT_A'],
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: ['VAT_A'],
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'l10n_lk_230100',
        tagNames: ['VAT_0'],
        useInTaxClosing: true,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'l10n_lk_230100',
        tagNames: ['VAT_0'],
        useInTaxClosing: true,
      },
    ]);
  });

  test('zero-rated, exempt and withholding taxes exist', () => {
    expect(tax('l10n_lk_tax_sale_0_g').taxGroupXmlid).toBe('l10n_lk_tax_group_zero_rated');
    expect(tax('l10n_lk_tax_sale_0_s').taxGroupXmlid).toBe('l10n_lk_tax_group_zero_rated');
    expect(LK_TAXES.some((row) => row.taxGroupXmlid === 'l10n_lk_tax_group_exempt')).toBe(true);
    expect(LK_TAXES.some((row) => row.taxGroupXmlid === 'l10n_lk_tax_group_wht')).toBe(true);
    expect(LK_TAXES.some((row) => row.taxGroupXmlid === 'l10n_lk_tax_group_ait')).toBe(true);
  });

  test('depreciation models are generated once each', () => {
    expect(LK_DEPRECIATION_MODELS).toHaveLength(9);
    expect(LK_DEPRECIATION_MODELS[0]).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
  });

  test('account tags come from the data file', () => {
    expect(
      LK_ACCOUNT_TAGS.map((tag) => [tag.xmlid, tag.name.en_US, tag.applicability, tag.countryCode]),
    ).toEqual([
      ['account_tag_ite', 'Income Tax Expense', 'accounts', 'LK'],
      ['account_tag_fc', 'Finance Costs', 'accounts', 'LK'],
      ['account_tag_oci', 'Other Comprehensive Income', 'accounts', 'LK'],
    ]);
  });
});
