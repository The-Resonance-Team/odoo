import { describe, expect, test } from 'bun:test';

import {
  KH_ACCOUNTS,
  KH_COUNTS,
  KH_FISCAL_POSITIONS,
  KH_PROVENANCE,
  KH_TAG_NAMES,
  KH_TAXES,
  KH_TAX_GROUPS,
} from '@odoo/addon-l10n-kh';

// The bundle is generated from odoo-old/addons/l10n_kh/data/template at Odoo 20
// commit 67611077d3ee by generate/bundle.ts, which asserts these counts.
describe('l10n_kh deployment bundle', () => {
  test('pins the audited source counts', () => {
    expect(KH_COUNTS).toEqual({
      accountRows: 191,
      accountGroups: 85,
      taxGroups: 13,
      fiscalPositions: 3,
      taxes: 47,
      percentTaxes: 47,
      groupTaxes: 0,
      repartitionLines: 196,
      tagNames: 48,
      alternativeLinks: 12,
      fiscalPositionLinks: 47,
    });
    expect(KH_ACCOUNTS).toHaveLength(191);
    expect(KH_TAX_GROUPS).toHaveLength(13);
    expect(KH_FISCAL_POSITIONS).toHaveLength(3);
    expect(KH_TAXES).toHaveLength(47);
    expect(KH_TAG_NAMES).toHaveLength(48);
  });

  test('records the pinned provenance', () => {
    expect(KH_PROVENANCE['module']).toBe('l10n_kh');
    expect(KH_PROVENANCE['odooCommit']).toBe('67611077d3ee');
  });

  test('keeps the account hierarchy values', () => {
    const group = KH_ACCOUNTS.find((row) => row.xmlid === 'l10n_kh_group_101_101');
    expect(group).toEqual({
      xmlid: 'l10n_kh_group_101_101',
      parentXmlid: null,
      active: false,
      code: '101',
      name: {
        en_US: 'A14 Stock of Raw Materials & Supplies',
        km_KH: 'A14 ស្តុកវត្ថុធាតុដើម និងសម្ភារផ្គត់ផ្គង់',
      },
      accountType: 'asset_current',
      reconcile: null,
      nonTrade: null,
    });
    const receivable = KH_ACCOUNTS.find((row) => row.xmlid === 'l10n_kh_account_10500');
    expect(receivable?.parentXmlid).toBe('l10n_kh_group_105_105');
    expect(receivable?.code).toBe('10500');
    expect(receivable?.accountType).toBe('asset_receivable');
    expect(receivable?.reconcile).toBe(true);
    expect(receivable?.active).toBe(true);
  });

  test('every account parent resolves', () => {
    const xmlids = new Set(KH_ACCOUNTS.map((row) => row.xmlid));
    for (const row of KH_ACCOUNTS) {
      if (row.parentXmlid !== null) expect(xmlids.has(row.parentXmlid)).toBe(true);
    }
  });

  test('tax groups and fiscal positions carry their country', () => {
    for (const group of KH_TAX_GROUPS) expect(group.countryCode).toBe('KH');
    expect(KH_FISCAL_POSITIONS.map((fp) => [fp.xmlid, fp.sequence, fp.countryCode])).toEqual([
      ['l10n_kh_fiscal_position_taxable_person', 10, 'KH'],
      ['l10n_kh_fiscal_position_non_taxable_person', 20, 'KH'],
      ['l10n_kh_fiscal_position_overseas_company', 30, null],
    ]);
  });

  test('the first tax keeps its four repartition lines', () => {
    const tax = KH_TAXES.find((row) => row.xmlid === 'l10n_kh_tax_sale_10_m_t');
    expect(tax?.amount).toBe('10');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.taxGroupXmlid).toBe('l10n_kh_tax_group_vat_10');
    expect(tax?.fiscalPositionXmlids).toEqual(['l10n_kh_fiscal_position_taxable_person']);
    expect(tax?.repartitionLines).toEqual([
      {
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'invoice',
        accountXmlid: null,
        tagNames: ['T7 01 12'],
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'invoice',
        accountXmlid: 'l10n_kh_account_20903',
        tagNames: ['T7 01 13'],
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'refund',
        accountXmlid: null,
        tagNames: ['T7 01 12'],
        useInTaxClosing: null,
      },
      {
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'refund',
        accountXmlid: 'l10n_kh_account_20903',
        tagNames: ['T7 01 13'],
        useInTaxClosing: null,
      },
    ]);
  });

  test('every tax cross-reference resolves inside the bundle', () => {
    const accountXmlids = new Set(KH_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(KH_TAXES.map((row) => row.xmlid));
    const groupXmlids = new Set(KH_TAX_GROUPS.map((row) => row.xmlid));
    const fpXmlids = new Set(KH_FISCAL_POSITIONS.map((row) => row.xmlid));
    for (const tax of KH_TAXES) {
      expect(tax.amountType).toBe('percent');
      if (tax.taxGroupXmlid !== null) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const alt of tax.originalTaxXmlids) expect(taxXmlids.has(alt)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(fpXmlids.has(fp)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('tag names are the distinct repartition tags in first-seen order', () => {
    const seen: string[] = [];
    for (const tax of KH_TAXES) {
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
      }
    }
    expect(KH_TAG_NAMES).toEqual(seen);
  });
});
