import { describe, expect, test } from 'bun:test';

import {
  GR_ACCOUNTS,
  GR_COUNTS,
  GR_FISCAL_POSITIONS,
  GR_TAG_NAMES,
  GR_TAXES,
  GR_TAX_GROUPS,
} from '@odoo/addon-l10n-gr';

describe('GR bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 455 accounts, 8 groups, 5 positions, 70 percent taxes, 316 repartition lines', () => {
    expect(GR_COUNTS).toEqual({
      accountRows: 455,
      accountTagLinks: 0,
      taxGroups: 8,
      fiscalPositions: 5,
      taxes: 70,
      percentTaxes: 70,
      groupTaxes: 0,
      repartitionLines: 316,
      tagNames: 39,
      fiscalPositionLinks: 98,
      originalTaxLinks: 77,
      inactiveTaxes: 58,
      inactiveByFirstColumn: 58,
    });
    expect(GR_ACCOUNTS).toHaveLength(455);
    expect(GR_TAX_GROUPS).toHaveLength(8);
    expect(GR_FISCAL_POSITIONS).toHaveLength(5);
    expect(GR_TAXES).toHaveLength(70);
    expect(GR_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(316);
  });

  test('every tax has a group, an amount and 4 or 6 repartition lines', () => {
    for (const tax of GR_TAXES) {
      expect(tax.taxGroupXmlid).not.toBeNull();
      expect(tax.amount).not.toBeNull();
      expect([4, 6]).toContain(tax.repartitionLines.length);
      expect(tax.amountType).toBe('percent');
    }
    expect(new Set(GR_TAXES.map((tax) => tax.amount))).toEqual(
      new Set(['0.0', '3.0', '4.0', '6.0', '9.0', '13.0', '17.0', '24.0']),
    );
  });

  test('the two active columns agree; 58 taxes are inactive', () => {
    expect(GR_TAXES.filter((tax) => !tax.active)).toHaveLength(58);
    for (const tax of GR_TAXES) expect(tax.active).toBe(tax.activeFirstColumn);
  });

  test('the distinct tag names are exactly the repartition tag names', () => {
    const used = new Set(
      GR_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect(GR_TAG_NAMES).toHaveLength(39);
    expect(GR_TAG_NAMES).toEqual([...GR_TAG_NAMES].sort());
    expect(new Set(GR_TAG_NAMES)).toEqual(used);
    expect(GR_TAG_NAMES).toContain('301rc');
    expect(GR_TAG_NAMES).toContain('386');
  });

  test('the 5 fiscal positions: Aegean zip split, EU group, import-export', () => {
    const byId = new Map(GR_FISCAL_POSITIONS.map((fp) => [fp.xmlid, fp]));
    expect(byId.get('fiscal_position_template_domestic')).toMatchObject({
      sequence: 10,
      autoApply: true,
      countryCode: 'GR',
      zipFrom: '10',
      zipTo: '69',
    });
    expect(byId.get('fiscal_position_template_domestic_aegan')).toMatchObject({
      sequence: 20,
      zipFrom: '70',
      zipTo: '85',
    });
    expect(byId.get('fiscal_position_template_EU')).toMatchObject({
      sequence: 30,
      vatRequired: true,
      countryCode: null,
      countryGroupXmlid: 'account.europe_vat',
    });
    expect(byId.get('fiscal_position_template_4')).toMatchObject({
      sequence: 40,
      countryGroupXmlid: 'account.europe_vat',
    });
    expect(byId.get('fiscal_position_template_import_export')).toMatchObject({
      sequence: 50,
      countryCode: null,
      countryGroupXmlid: null,
    });
  });

  test('keeps every account code unique and every repartition account in the chart', () => {
    const codes = GR_ACCOUNTS.map((account) => account.code);
    expect(new Set(codes).size).toBe(codes.length);
    const accountIds = new Set(GR_ACCOUNTS.map((account) => account.xmlid));
    for (const tax of GR_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });
});
