import { describe, expect, test } from 'bun:test';

import {
  MA_ACCOUNTS,
  MA_DEPRECIATION_MODELS,
  MA_FISCAL_POSITIONS,
  MA_TAG_NAMES,
  MA_TAXES,
  MA_TAX_GROUPS,
  type MaTaxBundleRow,
} from '@odoo/addon-l10n-ma';

const accountByXmlid = new Map(MA_ACCOUNTS.map((row) => [row.xmlid, row]));
const taxByXmlid = new Map(MA_TAXES.map((row) => [row.xmlid, row]));
const positionByXmlid = new Map(MA_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));

const unique = (values: readonly string[]): number => new Set(values).size;

const tax = (xmlid: string): MaTaxBundleRow => {
  const found = taxByXmlid.get(xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('Morocco chart/tax bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the template CSV counts', () => {
    expect(MA_ACCOUNTS).toHaveLength(634);
    expect(MA_TAXES).toHaveLength(77);
    expect(MA_TAX_GROUPS).toHaveLength(5);
    expect(MA_FISCAL_POSITIONS).toHaveLength(2);
    expect(MA_DEPRECIATION_MODELS).toHaveLength(4);
    expect(MA_TAG_NAMES).toHaveLength(120);
    expect(MA_TAXES.reduce((sum, row) => sum + row.repartitionLines.length, 0)).toBe(318);
  });

  test('xmlids are unique within each row kind', () => {
    expect(unique(MA_ACCOUNTS.map((row) => row.xmlid))).toBe(634);
    expect(unique(MA_TAXES.map((row) => row.xmlid))).toBe(77);
    expect(unique(MA_TAX_GROUPS.map((row) => row.xmlid))).toBe(5);
    expect(unique(MA_FISCAL_POSITIONS.map((row) => row.xmlid))).toBe(2);
    expect(unique(MA_DEPRECIATION_MODELS.map((row) => row.xmlid))).toBe(4);
    expect(unique(MA_TAG_NAMES)).toBe(120);
  });

  test('accounts keep their PCG code, type and the fr/ar translations', () => {
    expect(accountByXmlid.get('pcg_34211')).toMatchObject({
      code: '34211',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(accountByXmlid.get('pcg_34211')?.name).toEqual({
      en_US: 'Customers - Category A',
      fr: 'Clients - Catégorie A',
      ar: 'زبناء - صنف أ',
    });
    expect(accountByXmlid.get('pcg_4455')?.accountType).toBe('liability_current');
    expect(accountByXmlid.get('pcg_31211')?.accountType).toBe('asset_current');
  });

  test('every tax keeps its amount, group, exigibility and 4-line repartition', () => {
    const distribution = new Map<number, number>();
    for (const row of MA_TAXES) {
      distribution.set(
        row.repartitionLines.length,
        (distribution.get(row.repartitionLines.length) ?? 0) + 1,
      );
    }
    // 72 taxes with the four base/tax invoice/refund lines, 5 with two extra lines.
    expect(Object.fromEntries(distribution)).toEqual({ '4': 72, '6': 5 });

    const vat80 = tax('vat_out_20_80');
    expect(vat80).toMatchObject({
      amount: '20',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat_20',
      taxExigibility: 'on_payment',
      cashBasisTransitionAccountXmlid: 'pcg_44551',
      fiscalPositionXmlids: ['afpt_morocco'],
    });
    expect(
      vat80.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.tagNames,
      ]),
    ).toEqual([
      ['base', 'invoice', ['80B']],
      ['tax', 'invoice', ['80T']],
      ['base', 'refund', ['80B']],
      ['tax', 'refund', ['80T']],
    ]);
    expect(vat80.repartitionLines[1]).toMatchObject({
      accountXmlid: 'pcg_4455',
      factorPercent: null,
    });
    expect(tax('vat_in_20_146').typeTaxUse).toBe('purchase');
  });

  test('tax groups all declare Morocco', () => {
    expect(MA_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_vat_20',
      'tax_group_vat_14',
      'tax_group_vat_10',
      'tax_group_vat_7',
      'tax_group_vat_0',
    ]);
    for (const group of MA_TAX_GROUPS) expect(group.countryCode).toBe('MA');
    expect(MA_TAX_GROUPS[0]?.name).toEqual({ en_US: 'VAT 20%', fr: 'TVA 20%' });
  });

  test('fiscal positions keep their account mappings', () => {
    expect(positionByXmlid.get('afpt_morocco')).toMatchObject({
      sequence: 1,
      autoApply: true,
      countryCode: 'MA',
      accountMappings: [],
    });
    const importExport = positionByXmlid.get('afpt_imp_exp');
    expect(importExport?.sequence).toBe(2);
    expect(importExport?.countryCode).toBeNull();
    expect(importExport?.accountMappings).toHaveLength(6);
    expect(importExport?.accountMappings[0]).toEqual({
      sourceXmlid: 'pcg_7111',
      destinationXmlid: 'pcg_7113',
    });
    for (const mapping of importExport?.accountMappings ?? []) {
      expect(accountByXmlid.has(mapping.sourceXmlid)).toBe(true);
      expect(accountByXmlid.has(mapping.destinationXmlid)).toBe(true);
    }
  });

  test('depreciation models keep the Odoo method values', () => {
    expect(MA_DEPRECIATION_MODELS.map((row) => row.xmlid)).toEqual([
      'asset_no_depreciation',
      'asset_5_year_linear',
      'asset_10_year_linear',
      'asset_25_year_linear',
    ]);
    expect(MA_DEPRECIATION_MODELS[1]).toEqual({
      xmlid: 'asset_5_year_linear',
      method: 'linear',
      methodNumber: 5,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
  });

  test('tag names are the distinct repartition tags in first-seen order', () => {
    const seen: string[] = [];
    for (const row of MA_TAXES) {
      for (const line of row.repartitionLines) {
        for (const tag of line.tagNames) if (!seen.includes(tag)) seen.push(tag);
      }
    }
    expect(seen).toEqual([...MA_TAG_NAMES]);
    expect(MA_TAG_NAMES[0]).toBe('80B');
  });
});
