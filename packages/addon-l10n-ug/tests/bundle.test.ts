import { describe, expect, test } from 'bun:test';

import {
  UG_ACCOUNTS,
  UG_COUNTS,
  UG_FISCAL_POSITIONS,
  UG_PROVENANCE,
  UG_TAXES,
  UG_TAX_GROUPS,
  UG_TAX_TAG_NAMES,
} from '@odoo/addon-l10n-ug';

describe('UG bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('provenance names the l10n_ug template at the pinned commit', () => {
    expect(UG_PROVENANCE['module']).toBe('l10n_ug');
    expect(UG_PROVENANCE['template']).toBe('ug');
    expect(UG_PROVENANCE['odooCommit']).toBe('67611077d3ee');
  });

  test('every count is pinned', () => {
    expect(UG_COUNTS).toEqual({
      accountRows: 124,
      taxGroups: 1,
      fiscalPositions: 2,
      taxes: 18,
      saleTaxes: 9,
      purchaseTaxes: 9,
      activeTaxes: 12,
      inactiveTaxes: 6,
      repartitionLines: 80,
      tagReferences: 64,
      distinctTagNames: 32,
      fiscalPositionLinks: 18,
      originalTaxLinks: 12,
      reportColumns: 4,
      reportLines: 42,
      reportExpressions: 62,
    });
    expect(UG_ACCOUNTS).toHaveLength(124);
    expect(UG_TAX_GROUPS).toHaveLength(1);
    expect(UG_FISCAL_POSITIONS).toHaveLength(2);
    expect(UG_TAXES).toHaveLength(18);
    expect(UG_TAX_TAG_NAMES).toHaveLength(32);
  });

  test('accounts: no active/parent/depreciation/tag columns, codes carried verbatim', () => {
    for (const account of UG_ACCOUNTS) {
      expect(account.active).toBeNull();
      expect(account.parentXmlid).toBeNull();
      expect(account.depreciationModelXmlid).toBeNull();
      expect(account.tagXmlids).toEqual([]);
      expect(account.code).not.toBeNull();
    }
    const receivable = UG_ACCOUNTS.find((a) => a.xmlid === '3528');
    expect(receivable?.code).toBe('3528');
    expect(receivable?.accountType).toBe('asset_receivable');
    expect(receivable?.reconcile).toBe(true);
    // The xmlid is the Odoo record id, not the account code.
    expect(UG_ACCOUNTS.find((a) => a.xmlid === '4112')?.code).toBe('411201');
    expect(UG_ACCOUNTS.find((a) => a.xmlid === '4112')?.accountType).toBe('liability_current');
  });

  test('the single tax group carries the UG country', () => {
    expect(UG_TAX_GROUPS[0]?.xmlid).toBe('consumption_taxes');
    expect(UG_TAX_GROUPS[0]?.name).toEqual({ en_US: 'Consumption Taxes' });
    expect(UG_TAX_GROUPS[0]?.countryCode).toBe('UG');
  });

  test('fiscal positions: National (UG) then International (no country)', () => {
    expect(UG_FISCAL_POSITIONS.map((fp) => fp.xmlid)).toEqual([
      'fiscal_position_template_national',
      'fiscal_position_template_non_ugandian',
    ]);
    expect(UG_FISCAL_POSITIONS.map((fp) => fp.sequence)).toEqual([1, 2]);
    expect(UG_FISCAL_POSITIONS.map((fp) => fp.name.en_US)).toEqual(['National', 'International']);
    expect(UG_FISCAL_POSITIONS.map((fp) => fp.countryCode)).toEqual(['UG', null]);
    expect(UG_FISCAL_POSITIONS.every((fp) => fp.autoApply)).toBe(true);
  });

  test('taxes: 18 rows, one per fiscal position, grouped into consumption_taxes', () => {
    expect(UG_TAXES.filter((t) => t.typeTaxUse === 'sale')).toHaveLength(9);
    expect(UG_TAXES.filter((t) => t.typeTaxUse === 'purchase')).toHaveLength(9);
    for (const tax of UG_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(tax.sequence).toBe(10);
      expect(tax.taxGroupXmlid).toBe('consumption_taxes');
      expect(tax.fiscalPositionXmlids).toHaveLength(1);
      expect(tax.includeBaseAmount).toBe(false);
      expect(tax.repartitionLines.length).toBeGreaterThanOrEqual(4);
    }
    expect(UG_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(80);
    expect(UG_TAXES.filter((t) => !t.active).map((t) => t.xmlid)).toEqual([
      'sale_deemed_vat_18',
      'purchase_deemed_vat_18',
      'sale_deemed_capital_goods_18',
      'purchase_deemed_capital_goods_18',
      'sale_import_deferred_vat_18',
      'purchase_import_deferred_vat_18',
    ]);
  });

  test('deemed taxes carry the -100% reversal line on invoice and refund', () => {
    for (const xmlid of [
      'sale_deemed_vat_18',
      'purchase_deemed_vat_18',
      'sale_deemed_capital_goods_18',
      'purchase_deemed_capital_goods_18',
    ]) {
      const tax = UG_TAXES.find((t) => t.xmlid === xmlid);
      expect(tax?.repartitionLines).toHaveLength(6);
      const reversals = tax?.repartitionLines.filter((l) => l.factorPercent === '-100') ?? [];
      expect(reversals.map((l) => `${l.documentType}:${l.repartitionType}`)).toEqual([
        'invoice:tax',
        'refund:tax',
      ]);
      expect(reversals.every((l) => l.accountXmlid !== null)).toBe(true);
    }
  });

  test('exact decimal amounts stay text; zero-rated and exempt are 0', () => {
    expect(UG_TAXES.find((t) => t.xmlid === 'sale_vat_18')?.amount).toBe('18');
    expect(UG_TAXES.find((t) => t.xmlid === 'sale_zero_rated')?.amount).toBe('0');
    expect(UG_TAXES.find((t) => t.xmlid === 'sale_exempt')?.amount).toBe('0');
    expect(UG_TAXES.every((t) => t.repartitionLines.every((l) => l.useInTaxClosing === null))).toBe(
      true,
    );
  });

  test('the export and import positions remap six local taxes each', () => {
    const exportTax = UG_TAXES.find((t) => t.xmlid === 'sale_export_0');
    expect(exportTax?.originalTaxXmlids).toEqual([
      'sale_vat_18',
      'sale_zero_rated',
      'sale_exempt',
      'sale_deemed_vat_18',
      'sale_capital_goods_18',
      'sale_deemed_capital_goods_18',
    ]);
    const importTax = UG_TAXES.find((t) => t.xmlid === 'purchase_import_vat_18');
    expect(importTax?.originalTaxXmlids).toEqual([
      'purchase_capital_goods_18',
      'purchase_vat_18',
      'purchase_zero_rated',
      'purchase_deemed_capital_goods_18',
      'purchase_deemed_vat_18',
      'purchase_admin_exp_18',
    ]);
    expect(UG_TAXES.reduce((n, t) => n + t.originalTaxXmlids.length, 0)).toBe(12);
  });
});
