import { describe, expect, test } from 'bun:test';

import {
  GT_ACCOUNTS,
  GT_COUNTS,
  GT_DEPRECIATION_MODELS,
  GT_PROVENANCE,
  GT_TAXES,
  GT_TAX_GROUPS,
} from '@odoo/addon-l10n-gt';

describe('GT bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('provenance names the module, template, commit and sources', () => {
    expect(GT_PROVENANCE.module).toBe('l10n_gt');
    expect(GT_PROVENANCE.template).toBe('gt');
    expect(GT_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(GT_PROVENANCE.sources).toHaveLength(4);
    // l10n_gt ships no tax report XML.
    expect(GT_PROVENANCE.reportXml).toBeNull();
  });

  test('counts: 89 accounts, 3 groups, 5 depreciation models, 4 taxes, 16 lines', () => {
    expect(GT_ACCOUNTS).toHaveLength(89);
    expect(GT_TAX_GROUPS).toHaveLength(3);
    expect(GT_DEPRECIATION_MODELS).toHaveLength(5);
    expect(GT_TAXES).toHaveLength(4);
    expect(GT_TAXES.reduce((n, t) => n + t.repartitionLines.length, 0)).toBe(16);
    expect(GT_ACCOUNTS.reduce((n, a) => n + a.taxXmlids.length, 0)).toBe(47);
    expect(GT_ACCOUNTS.filter((a) => a.depreciationModelXmlid !== null)).toHaveLength(8);
    expect(GT_COUNTS).toMatchObject({
      accountRows: 89,
      taxGroups: 3,
      depreciationModels: 5,
      taxes: 4,
      percentTaxes: 4,
      groupTaxes: 0,
      repartitionLines: 16,
      tagNames: 0,
      fiscalPositionLinks: 0,
      originalTaxLinks: 0,
      accountTaxLinks: 47,
      accountDepreciationLinks: 8,
    });
  });

  test('accounts have unique codes and translated names', () => {
    expect(new Set(GT_ACCOUNTS.map((a) => a.code)).size).toBe(89);
    const receivable = GT_ACCOUNTS.find((a) => a.xmlid === 'cta110201');
    expect(receivable).toMatchObject({
      code: '1.1.02.01',
      accountType: 'asset_receivable',
      reconcile: true,
      name: { en_US: 'General Accounts Receivable', es: 'Cuentas por Cobrar Generales' },
      description: null,
    });
  });

  test('the tax table carries Odoo amounts, uses, groups and repartition accounts', () => {
    expect(
      GT_TAXES.map((t) => [
        t.xmlid,
        t.amount,
        t.typeTaxUse,
        t.taxGroupXmlid,
        t.priceIncludeOverride,
        t.repartitionLines.map((l) => l.accountXmlid),
      ]),
    ).toEqual([
      [
        'impuestos_plantilla_iva_por_cobrar',
        '12.0',
        'purchase',
        'tax_group_iva_12',
        'tax_included',
        [null, 'cta110301', null, 'cta110301'],
      ],
      [
        'impuestos_plantilla_iva_por_pagar',
        '12.0',
        'sale',
        'tax_group_iva_12',
        'tax_included',
        [null, 'cta210201', null, 'cta210201'],
      ],
      [
        'tax_vat_withhold',
        '-12.0',
        'purchase',
        'tax_group_iva_withhold_12',
        null,
        [null, 'cta210202', null, 'cta210202'],
      ],
      [
        'tax_isr_withhold',
        '-5.0',
        'purchase',
        'tax_group_isr_withhold_5',
        null,
        [null, 'cta210203', null, 'cta210203'],
      ],
    ]);
  });

  test('every repartition line is base/tax on invoice/refund with factor 100', () => {
    for (const tax of GT_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(tax.includeBaseAmount).toBe(false);
      expect(tax.repartitionLines.map((l) => l.repartitionType)).toEqual([
        'base',
        'tax',
        'base',
        'tax',
      ]);
      expect(tax.repartitionLines.map((l) => l.documentType)).toEqual([
        'invoice',
        'invoice',
        'refund',
        'refund',
      ]);
      for (const line of tax.repartitionLines) {
        expect(line.factorPercent).toBe('100');
        // No use_in_tax_closing or tag_ids column in the GT CSV.
        expect(line.useInTaxClosing).toBeNull();
        expect(line.tagNames).toEqual([]);
      }
      expect(tax.fiscalPositionXmlids).toEqual([]);
      expect(tax.originalTaxXmlids).toEqual([]);
    }
  });

  test('tax group names are English and Spanish', () => {
    expect(GT_TAX_GROUPS).toEqual([
      {
        xmlid: 'tax_group_iva_12',
        name: { en_US: 'VAT 12%', es: 'IVA 12%' },
        countryCode: 'GT',
      },
      {
        xmlid: 'tax_group_iva_withhold_12',
        name: { en_US: 'VAT 12% Withholding', es: 'Retención del IVA del 12%' },
        countryCode: 'GT',
      },
      {
        xmlid: 'tax_group_isr_withhold_5',
        name: { en_US: 'ISR 5% Withholding', es: 'Retención del ISR del 5%' },
        countryCode: 'GT',
      },
    ]);
  });

  test('depreciation models carry Odoo method, number and period', () => {
    expect(
      GT_DEPRECIATION_MODELS.map((d) => [d.xmlid, d.method, d.methodNumber, d.methodPeriod]),
    ).toEqual([
      ['asset_no_depreciation', 'no_depreciation', 0, 12],
      ['asset_3_year_linear', 'linear', 3, 12],
      ['asset_5_year_linear', 'linear', 5, 12],
      ['asset_10_year_linear', 'linear', 10, 12],
      ['asset_20_year_linear', 'linear', 20, 12],
    ]);
    expect(GT_DEPRECIATION_MODELS.every((d) => d.methodProgressFactor === null)).toBe(true);
  });

  test('every cross-reference in the bundle resolves', () => {
    const accountXmlids = new Set(GT_ACCOUNTS.map((a) => a.xmlid));
    const taxXmlids = new Set(GT_TAXES.map((t) => t.xmlid));
    const groupXmlids = new Set(GT_TAX_GROUPS.map((g) => g.xmlid));
    const depreciationXmlids = new Set(GT_DEPRECIATION_MODELS.map((d) => d.xmlid));
    for (const tax of GT_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
    for (const account of GT_ACCOUNTS) {
      for (const tax of account.taxXmlids) expect(taxXmlids.has(tax)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(depreciationXmlids.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
  });

  test('a translated tax keeps its Spanish description and invoice label', () => {
    const purchase = GT_TAXES.find((t) => t.xmlid === 'impuestos_plantilla_iva_por_cobrar');
    expect(purchase?.name).toEqual({ en_US: '12%' });
    expect(purchase?.description).toEqual({ en_US: 'Unpaid VAT', es: 'IVA por Cobrar' });
    expect(purchase?.invoiceLabel).toEqual({ en_US: 'Unpaid VAT', es: 'IVA por Cobrar' });
  });
});
