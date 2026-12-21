import { describe, expect, test } from 'bun:test';

import {
  MT_ACCOUNTS,
  MT_COUNTS,
  MT_FISCAL_POSITIONS,
  MT_TAG_NAMES,
  MT_TAXES,
  MT_TAX_GROUPS,
  MT_TAX_REPORT,
} from '@odoo/addon-l10n-mt';

function account(xmlid: string) {
  const row = MT_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
}

function tax(xmlid: string) {
  const row = MT_TAXES.find((t) => t.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
}

function position(xmlid: string) {
  const row = MT_FISCAL_POSITIONS.find((p) => p.xmlid === xmlid);
  if (!row) throw new Error(`missing fiscal position ${xmlid}`);
  return row;
}

describe('MT bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 481 accounts, 4 groups, 5 positions, 22 taxes, 88 lines, 76 tags', () => {
    expect(MT_ACCOUNTS).toHaveLength(481);
    expect(MT_TAX_GROUPS).toHaveLength(4);
    expect(MT_FISCAL_POSITIONS).toHaveLength(5);
    expect(MT_TAXES).toHaveLength(22);
    expect(MT_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(22);
    expect(MT_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(0);
    expect(MT_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(88);
    expect(MT_TAG_NAMES).toHaveLength(31);
    expect(MT_COUNTS).toEqual({
      accountRows: 481,
      taxGroups: 4,
      fiscalPositions: 5,
      taxes: 22,
      percentTaxes: 22,
      groupTaxes: 0,
      repartitionLines: 88,
      tagNames: 76,
      distinctTagNames: 31,
      fiscalPositionLinks: 40,
      originalTaxLinks: 25,
    });
  });

  test('account rows keep code, account type, reconcile and non_trade', () => {
    expect(account('mt_1000')).toMatchObject({
      code: '1000',
      name: { en_US: 'Intangible assets' },
      accountType: 'asset_fixed',
      reconcile: false,
      nonTrade: null,
    });
    expect(account('mt_2040')).toMatchObject({
      code: '2040',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(account('mt_3203')).toMatchObject({
      name: { en_US: 'VAT received' },
      accountType: 'liability_current',
    });
    expect(account('mt_5000')).toMatchObject({ accountType: 'income' });
    expect(account('mt_5550')).toMatchObject({ accountType: 'expense' });
    expect(new Set(MT_ACCOUNTS.map((a) => a.xmlid)).size).toBe(MT_ACCOUNTS.length);
    expect(new Set(MT_ACCOUNTS.map((a) => a.code)).size).toBe(MT_ACCOUNTS.length);
  });

  test('tax groups: VAT 18/7/5/0, all on country MT', () => {
    expect(MT_TAX_GROUPS.map((g) => [g.xmlid, g.name.en_US, g.countryCode])).toEqual([
      ['tax_group_mt_18', 'VAT 18%', 'MT'],
      ['tax_group_mt_7', 'VAT 7%', 'MT'],
      ['tax_group_mt_5', 'VAT 5%', 'MT'],
      ['tax_group_mt_0', 'VAT 0%', 'MT'],
    ]);
  });

  test('fiscal positions: sequence defaults, countries and country group', () => {
    expect(position('fiscal_position_mt_national')).toMatchObject({
      sequence: 10,
      autoApply: true,
      vatRequired: false,
      active: true,
      countryCode: 'MT',
      countryGroupXmlid: null,
    });
    expect(position('fiscal_position_mt_exempt')).toMatchObject({
      sequence: 0,
      autoApply: false,
      countryCode: null,
      countryGroupXmlid: null,
    });
    expect(position('fiscal_position_mt_person_private')).toMatchObject({
      sequence: 30,
      autoApply: true,
      countryCode: null,
      countryGroupXmlid: 'account.europe_vat',
    });
    expect(position('fiscal_position_mt_eu')).toMatchObject({
      sequence: 20,
      autoApply: true,
      vatRequired: true,
      countryGroupXmlid: 'account.europe_vat',
    });
    expect(position('fiscal_position_mt_eu_out')).toMatchObject({
      sequence: 40,
      autoApply: true,
      countryCode: null,
    });
  });

  test('tax rows: sequence, amount, group, positions and repartition tags', () => {
    const sale18 = tax('VAT_S_IN_MT_18_G');
    expect(sale18).toMatchObject({
      sequence: 1,
      name: { en_US: '18% G' },
      description: { en_US: 'Sale 18% in country Goods' },
      invoiceLabel: { en_US: '18% G' },
      amount: '18.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_mt_18',
      fiscalPositionXmlids: ['fiscal_position_mt_national', 'fiscal_position_mt_person_private'],
      originalTaxXmlids: [],
      includeBaseAmount: false,
    });
    expect(sale18.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['III.1_base'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['III.1_tax'],
        accountXmlid: 'mt_3203',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['III.1_base'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['III.1_tax'],
        accountXmlid: 'mt_3203',
      },
    ]);
    expect(tax('VAT_P_IN_MT_18_G').repartitionLines.map((l) => l.accountXmlid)).toEqual([
      null,
      'mt_2204',
      null,
      'mt_2204',
    ]);
    expect(tax('VAT_S_IN_MT_IC_NEU_0').originalTaxXmlids).toEqual([
      'VAT_S_IN_MT_18_S',
      'VAT_S_IN_MT_5_G',
      'VAT_S_IN_MT_7_S',
      'VAT_S_IN_MT_18_G',
      'VAT_S_IN_MT_7_G',
    ]);
    expect(tax('VAT_P_IN_MT_0').repartitionLines.map((l) => l.accountXmlid)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  test('every reference inside the bundle resolves', () => {
    const accountXmlids = new Set(MT_ACCOUNTS.map((a) => a.xmlid));
    const taxXmlids = new Set(MT_TAXES.map((t) => t.xmlid));
    const groupXmlids = new Set(MT_TAX_GROUPS.map((g) => g.xmlid));
    const positionXmlids = new Set(MT_FISCAL_POSITIONS.map((p) => p.xmlid));
    const tagNames = new Set(MT_TAG_NAMES);
    for (const t of MT_TAXES) {
      if (t.taxGroupXmlid) expect(groupXmlids.has(t.taxGroupXmlid)).toBe(true);
      for (const fp of t.fiscalPositionXmlids) expect(positionXmlids.has(fp)).toBe(true);
      for (const original of t.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of t.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) expect(tagNames.has(tag)).toBe(true);
      }
    }
    // Every tax tag the report reads exists in the tax bundle except the four
    // report-only ones no l10n_mt tax creates (II.4 and IV.4, capital goods).
    const reportTags = new Set(
      MT_TAX_REPORT.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)),
    );
    expect(reportTags.size).toBeGreaterThan(0);
    expect([...reportTags].filter((tag) => !tagNames.has(tag)).sort()).toEqual([
      'II.4_base',
      'II.4_tax',
      'IV.4_base',
      'IV.4_tax',
    ]);
    for (const tag of tagNames) expect(reportTags.has(tag)).toBe(true);
  });
});
