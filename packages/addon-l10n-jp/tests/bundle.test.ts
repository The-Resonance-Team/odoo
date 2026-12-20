import { describe, expect, test } from 'bun:test';

import {
  JP_ACCOUNTS,
  JP_ACCOUNT_TAGS,
  JP_COUNTS,
  JP_DEPRECIATION_MODELS,
  JP_FISCAL_POSITIONS,
  JP_TAG_NAMES,
  JP_TAXES,
  JP_TAX_GROUPS,
  type JpAccountBundleRow,
  type JpTaxBundleRow,
} from '@odoo/addon-l10n-jp';

function account(xmlid: string): JpAccountBundleRow {
  const row = JP_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
}

function tax(xmlid: string): JpTaxBundleRow {
  const row = JP_TAXES.find((t) => t.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
}

describe('JP bundle counts', () => {
  test('pins the generated counts', () => {
    expect(JP_COUNTS).toEqual({
      accountRows: 212,
      accountTags: 4,
      depreciationModels: 38,
      taxGroups: 5,
      fiscalPositions: 3,
      taxes: 55,
      repartitionLines: 270,
      distinctTagNames: 61,
      fiscalPositionLinks: 58,
      originalTaxLinks: 38,
    });
  });

  test('every collection has unique xmlids', () => {
    expect(new Set(JP_ACCOUNTS.map((r) => r.xmlid)).size).toBe(JP_ACCOUNTS.length);
    expect(new Set(JP_TAXES.map((r) => r.xmlid)).size).toBe(JP_TAXES.length);
    expect(new Set(JP_TAX_GROUPS.map((r) => r.xmlid)).size).toBe(JP_TAX_GROUPS.length);
    expect(new Set(JP_ACCOUNT_TAGS.map((r) => r.xmlid)).size).toBe(JP_ACCOUNT_TAGS.length);
  });
});

describe('JP tax groups and fiscal positions', () => {
  test('the five groups keep the CSV names, country and sequence', () => {
    expect(JP_TAX_GROUPS.map((g) => [g.xmlid, g.name.en_US, g.name.ja_JP, g.sequence])).toEqual([
      ['l10n_jp_tax_group_8', 'JCT 8%', '8%', 1],
      ['l10n_jp_tax_group_10', 'JCT 10%', '10%', 2],
      ['l10n_jp_tax_group_0', '0%', '0%', 3],
      ['l10n_jp_tax_group_exempt', 'Tax-exempt', '非課税', 4],
      ['l10n_jp_tax_group_wht', 'WHT', '源泉徴収', 5],
    ]);
    expect(JP_TAX_GROUPS.every((g) => g.countryCode === 'JP')).toBe(true);
  });

  test('fiscal positions: domestic and non-QII are JP, overseas has no country', () => {
    expect(JP_FISCAL_POSITIONS.map((f) => [f.xmlid, f.sequence, f.countryCode])).toEqual([
      ['l10n_jp_domestic_fiscal_position', 1, 'JP'],
      ['l10n_jp_non_qii_fiscal_position', 2, 'JP'],
      ['l10n_jp_overseas_fiscal_position', 3, null],
    ]);
    expect(JP_FISCAL_POSITIONS[2]?.name).toEqual({ en_US: 'Overseas', ja_JP: '海外取引' });
  });
});

describe('JP accounts', () => {
  test('keeps the 9-digit code, parent and en/ja text', () => {
    expect(account('l10n_jp_10A100021')).toEqual({
      xmlid: 'l10n_jp_10A100021',
      code: '10A100021',
      name: { en_US: 'Cash', ja_JP: '現金' },
      description: { en_US: 'Cash on hand.', ja_JP: '手元にある現金。' },
      accountType: 'asset_cash',
      parentXmlid: 'l10n_jp_10A100020',
      tagXmlids: [],
      reconcile: false,
      active: true,
      nonTrade: false,
      depreciationModelXmlid: null,
    });
  });

  test('the generic journal accounts are part of the template', () => {
    const row = account('account_journal_payment_debit_account_id');
    expect(row.code).toBe('999996');
    expect(row.accountType).toBe('asset_current');
    expect(row.reconcile).toBe(true);
    expect(row.active).toBe(true);
  });

  test('account tags are module-qualified and JP-only', () => {
    expect(JP_ACCOUNT_TAGS[0]).toEqual({
      xmlid: 'l10n_jp.account_tag_extraordinary',
      name: { en_US: 'Extraordinary Item', ja_JP: '特別損益' },
      applicability: 'accounts',
      countryCode: 'JP',
    });
  });

  test('depreciation models keep method, years and period', () => {
    expect(JP_DEPRECIATION_MODELS[0]).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(JP_DEPRECIATION_MODELS[1]).toEqual({
      xmlid: 'asset_2_year_linear',
      method: 'linear',
      methodNumber: 2,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
  });
});

describe('JP taxes', () => {
  test('a percent tax keeps its group, fiscal position and four repartition lines', () => {
    const row = tax('l10n_jp_tax_sale_10');
    expect(row.name).toEqual({ en_US: '10' });
    expect(row.amount).toBe('10');
    expect(row.amountType).toBe('percent');
    expect(row.typeTaxUse).toBe('sale');
    expect(row.taxGroupXmlid).toBe('l10n_jp_tax_group_10');
    expect(row.fiscalPositionXmlids).toEqual(['l10n_jp_domestic_fiscal_position']);
    expect(row.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        accountXmlid: null,
        tagNames: ['S2_3_1B'],
        useInTaxClosing: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        accountXmlid: 'l10n_jp_10B100890',
        tagNames: ['S1_3_2B'],
        useInTaxClosing: true,
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        accountXmlid: null,
        tagNames: ['S2_3_1B'],
        useInTaxClosing: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        accountXmlid: 'l10n_jp_10B100890',
        tagNames: ['S1_3_2B'],
        useInTaxClosing: true,
      },
    ]);
  });

  test('the withholding tax keeps its negative amount', () => {
    const row = tax('l10n_jp_tax_purchase_withhold');
    expect(row.amount).toBe('-10.21');
    expect(row.taxGroupXmlid).toBe('l10n_jp_tax_group_wht');
    expect(row.invoiceLabel).toEqual({ en_US: 'WH', ja_JP: '源泉徴収' });
    expect(row.repartitionLines[1]?.accountXmlid).toBe('l10n_jp_10B100690');
    expect(row.repartitionLines[1]?.useInTaxClosing).toBe(false);
  });

  test('original taxes are kept by xmlid', () => {
    expect(tax('l10n_jp_tax_sale_0_ex').originalTaxXmlids).toEqual([
      'l10n_jp_tax_sale_10',
      'l10n_jp_tax_sale_8',
    ]);
    expect(tax('l10n_jp_tax_purchase_10_nqi_80').originalTaxXmlids).toEqual([
      'l10n_jp_tax_purchase_10',
    ]);
  });

  test('an 80% non-qualified invoice tax splits the tax line 80/20', () => {
    const lines = tax('l10n_jp_tax_purchase_10_nqi_80').repartitionLines;
    expect(lines.slice(1, 3)).toEqual([
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '80',
        accountXmlid: 'l10n_jp_10A101151',
        tagNames: ['S2_3_12B_80'],
        useInTaxClosing: true,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '20',
        accountXmlid: null,
        tagNames: ['S2_3_12B_80'],
        useInTaxClosing: false,
      },
    ]);
  });

  test('tag names are the sorted distinct repartition tags', () => {
    const fromTaxes = new Set(
      JP_TAXES.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)),
    );
    expect(JP_TAG_NAMES).toEqual([...fromTaxes].sort());
    expect(JP_TAG_NAMES.length).toBe(61);
  });
});
