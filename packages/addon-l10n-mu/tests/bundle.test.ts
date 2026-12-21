import { describe, expect, test } from 'bun:test';

import {
  MU_ACCOUNTS,
  MU_COUNTS,
  MU_FISCAL_POSITIONS,
  MU_TAG_NAMES,
  MU_TAXES,
  MU_TAX_GROUPS,
  MU_TAX_REPORT,
} from '@odoo/addon-l10n-mu';

function account(xmlid: string) {
  const row = MU_ACCOUNTS.find((a) => a.xmlid === xmlid);
  if (!row) throw new Error(`missing account ${xmlid}`);
  return row;
}

function tax(xmlid: string) {
  const row = MU_TAXES.find((t) => t.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
}

function position(xmlid: string) {
  const row = MU_FISCAL_POSITIONS.find((p) => p.xmlid === xmlid);
  if (!row) throw new Error(`missing fiscal position ${xmlid}`);
  return row;
}

describe('MU bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 42 accounts, 2 groups, 2 positions, 12 taxes, 48 lines, 34 tags', () => {
    expect(MU_ACCOUNTS).toHaveLength(42);
    expect(MU_TAX_GROUPS).toHaveLength(2);
    expect(MU_FISCAL_POSITIONS).toHaveLength(2);
    expect(MU_TAXES).toHaveLength(12);
    expect(MU_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(12);
    expect(MU_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(0);
    expect(MU_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(48);
    expect(MU_TAG_NAMES).toHaveLength(17);
    expect(MU_COUNTS).toEqual({
      accountRows: 42,
      taxGroups: 2,
      fiscalPositions: 2,
      taxes: 12,
      percentTaxes: 12,
      groupTaxes: 0,
      repartitionLines: 48,
      tagNames: 34,
      distinctTagNames: 17,
      fiscalPositionLinks: 12,
      originalTaxLinks: 4,
    });
  });

  test('account rows keep code, account type, reconcile, non_trade and tag ids', () => {
    expect(account('mu_receivable')).toMatchObject({
      code: '1210',
      name: { en_US: 'Account Receivable' },
      accountType: 'asset_receivable',
      reconcile: true,
      nonTrade: null,
      tagXmlids: [],
    });
    expect(account('mu_income')).toMatchObject({
      code: '4000',
      accountType: 'income',
      reconcile: false,
      tagXmlids: ['account.account_tag_operating'],
    });
    expect(account('mu_tax_paid')).toMatchObject({
      code: '1310',
      accountType: 'asset_current',
      reconcile: false,
    });
    expect(account('mu_stock_valuation')).toMatchObject({
      code: '1101',
      accountType: 'asset_current',
      reconcile: false,
    });
    expect(new Set(MU_ACCOUNTS.map((a) => a.xmlid)).size).toBe(MU_ACCOUNTS.length);
    expect(new Set(MU_ACCOUNTS.map((a) => a.code)).size).toBe(MU_ACCOUNTS.length);
  });

  test('tax groups: VAT 15% and VAT 0%, both on country MU', () => {
    expect(MU_TAX_GROUPS.map((g) => [g.xmlid, g.name.en_US, g.countryCode])).toEqual([
      ['mu_tax_group_vat_15', 'VAT 15%', 'MU'],
      ['mu_tax_group_vat_0', 'VAT 0%', 'MU'],
    ]);
  });

  test('fiscal positions: domestic on MU, EX without a country', () => {
    expect(position('mu_fp_domestic')).toMatchObject({
      sequence: 10,
      name: { en_US: 'Domestic' },
      autoApply: true,
      vatRequired: false,
      active: true,
      countryCode: 'MU',
      countryGroupXmlid: null,
    });
    expect(position('mu_fp_ex')).toMatchObject({
      sequence: 20,
      name: { en_US: 'Import/Export (EX)' },
      autoApply: true,
      countryCode: null,
      countryGroupXmlid: null,
    });
  });

  test('tax rows: amount, group, positions and repartition tags', () => {
    expect(tax('mu_tax_sale_15')).toMatchObject({
      // account.tax.sequence defaults to 1; the CSV has no sequence column.
      sequence: 1,
      name: { en_US: '15%' },
      description: { en_US: '15% Standard rate' },
      invoiceLabel: { en_US: '15%' },
      amount: '15',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'mu_tax_group_vat_15',
      fiscalPositionXmlids: ['mu_fp_domestic'],
      originalTaxXmlids: [],
      includeBaseAmount: false,
    });
    expect(tax('mu_tax_sale_15').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['T1_4_value'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['T1_4_vat'],
        accountXmlid: 'mu_tax_received',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['T1_4_value'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['T1_4_vat'],
        accountXmlid: 'mu_tax_received',
      },
    ]);
    expect(tax('mu_tax_purchase_15_import')).toMatchObject({
      amount: '15',
      typeTaxUse: 'purchase',
      fiscalPositionXmlids: ['mu_fp_ex'],
      originalTaxXmlids: ['mu_tax_purchase_15'],
    });
    expect(tax('mu_tax_sale_0_export').originalTaxXmlids).toEqual(['mu_tax_sale_15']);
    expect(tax('mu_tax_purchase_import_exempt').originalTaxXmlids).toEqual([
      'mu_tax_purchase_exempt',
    ]);
    expect(tax('mu_tax_sale_0').repartitionLines.map((l) => l.tagNames)).toEqual([
      ['T1_2_value'],
      [],
      ['T1_2_value'],
      [],
    ]);
  });

  test('every reference inside the bundle resolves', () => {
    const accountXmlids = new Set(MU_ACCOUNTS.map((a) => a.xmlid));
    const taxXmlids = new Set(MU_TAXES.map((t) => t.xmlid));
    const groupXmlids = new Set(MU_TAX_GROUPS.map((g) => g.xmlid));
    const positionXmlids = new Set(MU_FISCAL_POSITIONS.map((p) => p.xmlid));
    const tagNames = new Set(MU_TAG_NAMES);
    for (const t of MU_TAXES) {
      if (t.taxGroupXmlid) expect(groupXmlids.has(t.taxGroupXmlid)).toBe(true);
      for (const fp of t.fiscalPositionXmlids) expect(positionXmlids.has(fp)).toBe(true);
      for (const original of t.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of t.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) expect(tagNames.has(tag)).toBe(true);
      }
    }
    // Every tax tag the report reads exists in the tax bundle except the three
    // report-only ones no l10n_mu_account tax creates.
    const reportTags = new Set(
      MU_TAX_REPORT.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)),
    );
    expect(reportTags.size).toBeGreaterThan(0);
    expect([...reportTags].filter((tag) => !tagNames.has(tag)).sort()).toEqual([
      'T12_tag',
      'T1_3_value',
      'T2_vat',
    ]);
    for (const tag of tagNames) expect(reportTags.has(tag)).toBe(true);
  });
});
