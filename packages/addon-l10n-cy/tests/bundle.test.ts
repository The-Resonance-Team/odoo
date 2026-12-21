import { describe, expect, test } from 'bun:test';

import {
  CY_ACCOUNTS,
  CY_COUNTS,
  CY_FISCAL_POSITIONS,
  CY_TAG_NAMES,
  CY_TAXES,
  CY_TAX_GROUPS,
  type CyTaxBundleRow,
} from '@odoo/addon-l10n-cy';

const tax = (xmlid: string): CyTaxBundleRow => {
  const found = CY_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('CY bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 170 accounts, 5 groups, 5 positions, 29 taxes, 124 lines, 11 tags', () => {
    expect(CY_ACCOUNTS).toHaveLength(170);
    expect(CY_TAX_GROUPS).toHaveLength(5);
    expect(CY_FISCAL_POSITIONS).toHaveLength(5);
    expect(CY_TAXES).toHaveLength(29);
    expect(CY_TAXES.filter((row) => row.amountType === 'percent')).toHaveLength(29);
    expect(CY_TAXES.filter((row) => row.amountType === 'group')).toHaveLength(0);
    const lines = CY_TAXES.flatMap((row) => row.repartitionLines);
    expect(lines).toHaveLength(124);
    expect(CY_TAG_NAMES).toHaveLength(11);
    expect([...new Set(lines.flatMap((line) => line.tagNames))].sort()).toEqual(
      [...CY_TAG_NAMES].sort(),
    );
    expect(CY_TAXES.reduce((n, row) => n + row.childrenTaxXmlids.length, 0)).toBe(0);
    expect(CY_TAXES.reduce((n, row) => n + row.originalTaxXmlids.length, 0)).toBe(48);
    expect(CY_TAXES.reduce((n, row) => n + row.fiscalPositionXmlids.length, 0)).toBe(49);
    expect(CY_COUNTS).toEqual({
      accountRows: 170,
      taxGroups: 5,
      fiscalPositions: 5,
      taxes: 29,
      percentTaxes: 29,
      groupTaxes: 0,
      repartitionLines: 124,
      tagNames: 11,
      filiationLinks: 0,
      alternativeLinks: 48,
      fiscalPositionLinks: 49,
    });
  });

  test('accounts use the Odoo template code as their xmlid suffix', () => {
    expect(new Set(CY_ACCOUNTS.map((row) => row.xmlid)).size).toBe(170);
    expect(new Set(CY_ACCOUNTS.map((row) => row.code)).size).toBe(170);
    for (const row of CY_ACCOUNTS) expect(row.xmlid).toBe(`cy_${row.code}`);
    // The CSV has no parent_id, active or depreciation_model_id column.
    for (const row of CY_ACCOUNTS) {
      expect(row.parentXmlid).toBeNull();
      expect(row.active).toBeNull();
      expect(row.depreciationModelXmlid).toBeNull();
    }
    expect(CY_ACCOUNTS.filter((row) => row.reconcile).map((row) => row.xmlid)).toEqual([
      'cy_1100',
      'cy_1120',
      'cy_1140',
      'cy_1150',
      'cy_2100',
      'cy_2120',
      'cy_2200',
      'cy_2205',
      'cy_2250',
    ]);
    expect(CY_ACCOUNTS.filter((row) => row.nonTrade).map((row) => row.xmlid)).toEqual([
      'cy_2200',
      'cy_2205',
    ]);
  });

  test('every repartition account and tag resolves inside the bundle', () => {
    const accountXmlids = new Set(CY_ACCOUNTS.map((row) => row.xmlid));
    const tagNames = new Set(CY_TAG_NAMES);
    for (const row of CY_TAXES) {
      for (const line of row.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
        for (const tag of line.tagNames) expect(tagNames.has(tag)).toBe(true);
      }
    }
  });

  test('repartition lines keep the CSV values and Odoo defaults', () => {
    const lines = CY_TAXES.flatMap((row) => row.repartitionLines);
    expect(new Set(lines.map((line) => line.repartitionType))).toEqual(new Set(['base', 'tax']));
    expect(new Set(lines.map((line) => line.documentType))).toEqual(new Set(['invoice', 'refund']));
    expect(new Set(lines.map((line) => line.factorPercent))).toEqual(new Set(['100', '-100']));
    // The CSV never sets use_in_tax_closing, so Odoo computes it.
    for (const line of lines) expect(line.useInTaxClosing).toBeNull();
    for (const row of CY_TAXES) {
      expect(row.repartitionLines.length).toBeGreaterThanOrEqual(4);
      expect(row.repartitionLines.length).toBeLessThanOrEqual(6);
    }
  });

  test('the 19% goods sale tax keeps its four repartition lines', () => {
    const row = tax('VAT_S_IN_CY_19_G');
    expect(row.name).toEqual({ en_US: '19%' });
    expect(row.description).toMatchObject({
      en_US: 'Standard rate of 19% for goods sold in country',
    });
    expect(row.invoiceLabel).toEqual({ en_US: '19%' });
    expect(row.amount).toBe('19.0');
    expect(row.amountType).toBe('percent');
    expect(row.typeTaxUse).toBe('sale');
    expect(row.sequence).toBe(1);
    expect(row.active).toBe(true);
    expect(row.taxGroupXmlid).toBe('tax_group_19');
    expect(row.fiscalPositionXmlids).toEqual([
      'fiscal_position_cy_person_private',
      'fiscal_position_cy_national',
    ]);
    expect(row.includeBaseAmount).toBe(false);
    expect(row.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['6'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['1'],
        accountXmlid: 'cy_2201',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['6'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['1'],
        accountXmlid: 'cy_2201',
      },
    ]);
    expect(tax('VAT_P_IN_CY_19_G').typeTaxUse).toBe('purchase');
  });

  test('tax groups and fiscal positions keep the chart data', () => {
    expect(CY_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_19',
      'tax_group_9',
      'tax_group_5',
      'tax_group_3',
      'tax_group_0',
    ]);
    expect(CY_TAX_GROUPS.map((row) => row.name.en_US)).toEqual([
      'VAT 19%',
      'VAT 9%',
      'VAT 5%',
      'VAT 3%',
      'VAT 0%',
    ]);
    for (const row of CY_TAX_GROUPS) expect(row.countryCode).toBe('CY');
    expect(
      CY_FISCAL_POSITIONS.map((row) => [row.xmlid, row.sequence, row.autoApply, row.vatRequired]),
    ).toEqual([
      ['fiscal_position_cy_national', 2, true, true],
      ['fiscal_position_cy_exempt', 1, false, false],
      ['fiscal_position_cy_person_private', 4, true, false],
      ['fiscal_position_cy_eu', 3, true, true],
      ['fiscal_position_cy_abroad', 5, true, false],
    ]);
    expect(CY_FISCAL_POSITIONS[0]?.countryCode).toBe('CY');
    expect(CY_FISCAL_POSITIONS[3]?.countryGroupXmlid).toBe('account.europe_vat');
    expect(CY_FISCAL_POSITIONS[2]?.countryGroupXmlid).toBe('account.europe_vat');
  });

  test('exempt taxes replace the eight standard sale taxes', () => {
    expect(tax('EXEMPT_S').originalTaxXmlids).toEqual([
      'VAT_S_IN_CY_19_S',
      'VAT_S_IN_CY_5_S',
      'VAT_S_IN_CY_9_S',
      'VAT_S_IN_CY_3_S',
      'VAT_S_IN_CY_3_G',
      'VAT_S_IN_CY_5_G',
      'VAT_S_IN_CY_9_G',
      'VAT_S_IN_CY_19_G',
    ]);
  });

  test('translated fields keep the English msgid, Greek and Turkish text', () => {
    const receivable = CY_ACCOUNTS.find((row) => row.xmlid === 'cy_1100');
    expect(receivable?.name).toEqual({
      en_US: 'Accounts receivable',
      el_GR: 'Εισπρακτέοι λογαριασμοί',
      tr_TR: 'Alacak hesapları',
    });
    expect(CY_TAX_GROUPS[0]?.name).toEqual({
      en_US: 'VAT 19%',
      el_GR: 'ΦΠΑ 19%',
      tr_TR: 'KDV %19',
    });
  });
});
