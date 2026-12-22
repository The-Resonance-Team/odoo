import { describe, expect, test } from 'bun:test';

import {
  SK_ACCOUNTS,
  SK_COUNTS,
  SK_DEPRECIATION_MODELS,
  SK_FISCAL_POSITIONS,
  SK_PROVENANCE,
  SK_TAXES,
  SK_TAX_GROUPS,
} from '@odoo/addon-l10n-sk';

const unique = (values: readonly string[]): boolean => new Set(values).size === values.length;

describe('SK chart/tax bundle (l10n_sk data/template)', () => {
  test('provenance pins the Odoo 20 commit and the five template files', () => {
    expect(SK_PROVENANCE.commit).toBe('67611077d3ee');
    expect(SK_PROVENANCE.module).toBe('l10n_sk');
    expect(SK_PROVENANCE.files).toHaveLength(5);
    for (const file of SK_PROVENANCE.files) expect(file.startsWith('addons/l10n_sk/')).toBe(true);
  });

  test('the counts describe the exported rows', () => {
    expect(SK_ACCOUNTS).toHaveLength(SK_COUNTS.accountRows);
    expect(SK_TAX_GROUPS).toHaveLength(SK_COUNTS.taxGroups);
    expect(SK_FISCAL_POSITIONS).toHaveLength(SK_COUNTS.fiscalPositions);
    expect(SK_TAXES).toHaveLength(SK_COUNTS.taxes);
    expect(SK_DEPRECIATION_MODELS).toHaveLength(SK_COUNTS.depreciationModels);
    expect(SK_TAXES.reduce((sum, tax) => sum + tax.repartitionLines.length, 0)).toBe(
      SK_COUNTS.repartitionLines,
    );
    expect(SK_TAXES.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0)).toBe(
      SK_COUNTS.fiscalPositionLinks,
    );
    expect(SK_ACCOUNTS.reduce((sum, account) => sum + account.taxXmlids.length, 0)).toBe(
      SK_COUNTS.accountTaxLinks,
    );
    const tagNames = new Set(
      SK_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect(tagNames.size).toBe(SK_COUNTS.tagNames);
  });

  test('every xmlid is unique within its model', () => {
    expect(unique(SK_ACCOUNTS.map((row) => row.xmlid))).toBe(true);
    expect(unique(SK_TAXES.map((row) => row.xmlid))).toBe(true);
    expect(unique(SK_TAX_GROUPS.map((row) => row.xmlid))).toBe(true);
    expect(unique(SK_FISCAL_POSITIONS.map((row) => row.xmlid))).toBe(true);
    expect(unique(SK_DEPRECIATION_MODELS.map((row) => row.xmlid))).toBe(true);
  });

  test('every cross reference resolves inside the bundle', () => {
    const accountIds = new Set(SK_ACCOUNTS.map((row) => row.xmlid));
    const taxIds = new Set(SK_TAXES.map((row) => row.xmlid));
    const groupIds = new Set(SK_TAX_GROUPS.map((row) => row.xmlid));
    const fiscalPositionIds = new Set(SK_FISCAL_POSITIONS.map((row) => row.xmlid));
    const depreciationIds = new Set(SK_DEPRECIATION_MODELS.map((row) => row.xmlid));
    for (const account of SK_ACCOUNTS) {
      for (const taxId of account.taxXmlids) expect(taxIds.has(taxId)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(depreciationIds.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
    for (const tax of SK_TAXES) {
      if (tax.taxGroupXmlid) expect(groupIds.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(fiscalPositionIds.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        expect(['base', 'tax']).toContain(line.repartitionType);
        expect(['invoice', 'refund']).toContain(line.documentType);
        if (line.accountXmlid) expect(accountIds.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('tax groups declare the Slovak country and taxes carry their rate', () => {
    for (const group of SK_TAX_GROUPS) expect(group.countryCode).toBe('SK');
    const byId = new Map(SK_TAXES.map((tax) => [tax.xmlid, tax]));
    expect(byId.get('vy_tuz_23')?.amount).toBe('23.0');
    expect(byId.get('vy_tuz_23')?.typeTaxUse).toBe('sale');
    expect(byId.get('vs_tuz_23')?.typeTaxUse).toBe('purchase');
    expect(byId.get('vy_tuz_23')?.repartitionLines.map((line) => line.repartitionType)).toEqual([
      'base',
      'tax',
      'base',
      'tax',
    ]);
  });

  test('keeps the accounts the SK template points at', () => {
    const codes = new Map(SK_ACCOUNTS.map((row) => [row.xmlid, row.code]));
    expect(codes.get('chart_sk_112000')).toBe('112000');
    expect(codes.get('chart_sk_343220')).toBe('343220');
    expect(codes.get('chart_sk_663000')).toBe('663000');
  });
});
