import { describe, expect, test } from 'bun:test';

import {
  KE_ACCOUNTS,
  KE_COUNTS,
  KE_FISCAL_POSITIONS,
  KE_ITEM_CODES,
  KE_ITEM_TAX_RATE_VALUES,
  KE_PROVENANCE,
  KE_TAG_NAMES,
  KE_TAXES,
  KE_TAX_GROUPS,
} from '@odoo/addon-l10n-ke';

describe('Kenya deployment bundle (l10n_ke data files)', () => {
  test('pins the generated counts', () => {
    expect(KE_COUNTS).toEqual({
      accountRows: 128,
      taxGroups: 5,
      fiscalPositions: 2,
      itemCodes: 343,
      taxes: 29,
      percentTaxes: 29,
      groupTaxes: 0,
      repartitionLines: 116,
      tagNames: 17,
      alternativeLinks: 4,
      fiscalPositionLinks: 11,
    });
    expect(KE_PROVENANCE.odooCommit).toBe('67611077d3ee');
  });

  test('accounts keep unique xmlids and codes', () => {
    expect(KE_ACCOUNTS).toHaveLength(128);
    expect(new Set(KE_ACCOUNTS.map((row) => row.xmlid)).size).toBe(128);
    expect(new Set(KE_ACCOUNTS.map((row) => row.code)).size).toBe(128);
    const stock = KE_ACCOUNTS.find((row) => row.xmlid === 'ke1001');
    expect(stock).toMatchObject({
      code: '1001',
      name: { en_US: 'Stock' },
      accountType: 'asset_current',
      reconcile: false,
      nonTrade: null,
    });
  });

  test('tax groups are Kenyan and keep the CSV order', () => {
    expect(KE_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_16',
      'tax_group_8',
      'tax_group_0',
      'tax_group_withholding',
      'tax_group_catering_levy',
    ]);
    expect(KE_TAX_GROUPS.map((row) => row.name.en_US)).toEqual([
      'VAT 16%',
      'VAT 8%',
      'VAT 0%',
      'Withholding Tax',
      '2% CTL',
    ]);
    expect(KE_TAX_GROUPS.every((row) => row.countryCode === 'KE')).toBe(true);
  });

  test('fiscal positions keep sequence, auto-apply and country', () => {
    expect(KE_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_national',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        countryCode: 'KE',
      },
      {
        xmlid: 'fiscal_position_template_non_kenyan',
        sequence: 2,
        name: { en_US: 'International' },
        autoApply: true,
        countryCode: null,
      },
    ]);
  });

  test('standard VAT taxes keep amount, group and four repartition lines', () => {
    const st16 = KE_TAXES.find((row) => row.xmlid === 'ST16');
    expect(st16).toMatchObject({
      amount: '16.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_16',
      active: true,
      taxScope: null,
      priceIncludeOverride: null,
      taxExigibility: null,
      fiscalPositionXmlids: ['fiscal_position_template_national'],
    });
    expect(
      st16?.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.tagNames,
      ]),
    ).toEqual([
      ['base', 'invoice', ['16% Sales Base']],
      ['tax', 'invoice', ['16% Sales Tax']],
      ['base', 'refund', ['16% Sales Base']],
      ['tax', 'refund', ['16% Sales Tax']],
    ]);
    const pt16 = KE_TAXES.find((row) => row.xmlid === 'PT16');
    expect(pt16?.repartitionLines[1]).toMatchObject({
      tagNames: ['16% Purchases Tax'],
      accountXmlid: 'ke1110',
      factorPercent: '100',
    });
  });

  test('keeps the cash-basis withholding taxes on payment', () => {
    const swt2 = KE_TAXES.find((row) => row.xmlid === 'SWT2');
    expect(swt2).toMatchObject({
      amount: '-2.0',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_withholding',
      taxExigibility: 'on_payment',
      cashBasisTransitionAccountXmlid: 'ke112001',
    });
    expect(swt2?.repartitionLines[1]?.accountXmlid).toBe('ke1120');
    const pwt2 = KE_TAXES.find((row) => row.xmlid === 'PWT2');
    expect(pwt2).toMatchObject({
      amount: '-2.0',
      typeTaxUse: 'purchase',
      taxExigibility: 'on_payment',
      cashBasisTransitionAccountXmlid: 'ke220301',
    });
  });

  test('inactive withholding variants stay inactive', () => {
    const inactive = KE_TAXES.filter((row) => !row.active).map((row) => row.xmlid);
    expect(inactive).toEqual([
      'SWT3',
      'SWT5',
      'SWT10',
      'SWT12',
      'SWT15',
      'SWT20',
      'SWT25',
      'SWT30',
      'PWT3',
      'PWT5',
      'PWT10',
      'PWT12',
      'PWT15',
      'PWT20',
      'PWT25',
      'PWT30',
    ]);
  });

  test('alternative and import taxes reference real taxes', () => {
    const known = new Set(KE_TAXES.map((row) => row.xmlid));
    for (const tax of KE_TAXES) {
      for (const ref of tax.originalTaxXmlids) expect(known.has(ref)).toBe(true);
    }
    expect(KE_TAXES.find((row) => row.xmlid === 'PT0')?.originalTaxXmlids).toEqual(['PT8', 'PT16']);
    expect(KE_TAXES.find((row) => row.xmlid === 'ST0EXPORT')?.originalTaxXmlids).toEqual([
      'ST16',
      'ST8',
    ]);
    expect(KE_TAXES.find((row) => row.xmlid === 'PTIM16S')).toMatchObject({
      taxScope: 'service',
      fiscalPositionXmlids: ['fiscal_position_template_non_kenyan'],
    });
  });

  test('every repartition account and tax group resolves', () => {
    const accounts = new Set(KE_ACCOUNTS.map((row) => row.xmlid));
    const groups = new Set(KE_TAX_GROUPS.map((row) => row.xmlid));
    for (const tax of KE_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('item codes are unique and use only the five tax-rate values', () => {
    expect(KE_ITEM_CODES).toHaveLength(343);
    expect(new Set(KE_ITEM_CODES.map((row) => row.xmlid)).size).toBe(343);
    expect(new Set(KE_ITEM_CODES.map((row) => row.code)).size).toBe(343);
    const allowed = new Set<string>(KE_ITEM_TAX_RATE_VALUES);
    for (const row of KE_ITEM_CODES) {
      expect(row.code.length).toBeGreaterThan(0);
      expect(row.description.length).toBeGreaterThan(0);
      expect(row.taxRate === null || allowed.has(row.taxRate)).toBe(true);
    }
    const rates = new Map<string, number>();
    for (const row of KE_ITEM_CODES)
      rates.set(row.taxRate ?? 'null', (rates.get(row.taxRate ?? 'null') ?? 0) + 1);
    expect(Object.fromEntries([...rates].sort())).toEqual({ A: 1, B: 16, C: 45, D: 3, E: 278 });
  });

  test('the one linked item code resolves from its tax', () => {
    const linked = KE_TAXES.filter((row) => row.l10nKeItemCodeXmlid !== null);
    expect(linked.map((row) => [row.xmlid, row.l10nKeItemCodeXmlid])).toEqual([
      ['ST0EXPORT', 'item_code_2023_00011200'],
    ]);
    const codes = new Set(KE_ITEM_CODES.map((row) => row.xmlid));
    for (const tax of linked) expect(codes.has(tax.l10nKeItemCodeXmlid as string)).toBe(true);
  });

  test('tag names are the distinct repartition tags in first-seen order', () => {
    const seen: string[] = [];
    for (const tax of KE_TAXES) {
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
      }
    }
    expect(KE_TAG_NAMES).toEqual(seen);
    expect(KE_TAG_NAMES).toHaveLength(17);
  });
});
