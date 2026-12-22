import { describe, expect, test } from 'bun:test';

import {
  GW_CHART,
  GW_CHARTS,
  GW_SYSCEBNL_CHART,
  gwTaxTagNames,
  type GwTaxBundleRow,
} from '@odoo/addon-l10n-gw';

const byXmlid = (taxes: readonly GwTaxBundleRow[], xmlid: string): GwTaxBundleRow => {
  const tax = taxes.find((row) => row.xmlid === xmlid);
  if (!tax) throw new Error(`missing tax ${xmlid}`);
  return tax;
};

const TAX_XMLIDS = [
  'tva_sale_19',
  'tva_purchase_19',
  'tva_sale_10',
  'tva_purchase_10',
  'tva_sale_5',
  'tva_purchase_5',
  'tva_export_0',
  'tva_import_0',
  'tva_exempt_0',
  'tva_purchase_exempt_0',
  'tva_withholding_19',
  'tva_withholding_10',
];

describe('GW bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('both charts carry 4 groups, 2 positions, 12 taxes, 48 repartition lines and 12 tags', () => {
    for (const chart of [GW_CHART, GW_SYSCEBNL_CHART]) {
      expect(chart.taxGroups).toHaveLength(4);
      expect(chart.fiscalPositions).toHaveLength(2);
      expect(chart.taxes).toHaveLength(12);
      expect(chart.taxes.flatMap((tax) => tax.repartitionLines)).toHaveLength(48);
      expect(gwTaxTagNames(chart)).toHaveLength(12);
    }
    expect(Object.keys(GW_CHARTS).sort()).toEqual(['gw', 'gw_syscebnl']);
  });

  test('taxes keep CSV order and every tax has the four base/tax invoice/refund lines', () => {
    expect(GW_CHART.taxes.map((tax) => tax.xmlid)).toEqual(TAX_XMLIDS);
    expect(GW_SYSCEBNL_CHART.taxes.map((tax) => tax.xmlid)).toEqual(
      TAX_XMLIDS.map((xmlid) => xmlid.replace(/^tva_/, 'syscebnl_tva_')),
    );
    for (const tax of [...GW_CHART.taxes, ...GW_SYSCEBNL_CHART.taxes]) {
      expect(
        tax.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
      // No repartition row sets factor_percent: Odoo's 100 default applies.
      expect(tax.repartitionLines.every((line) => line.factorPercent === null)).toBe(true);
    }
  });

  test('the 5% taxes are sale/purchase percent taxes of tax_group_5', () => {
    const sale = byXmlid(GW_CHART.taxes, 'tva_sale_5');
    expect(sale).toMatchObject({
      name: { en_US: '5%' },
      amount: '5.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      active: true,
      taxGroupXmlid: 'tax_group_5',
      includeBaseAmount: false,
    });
    expect(sale.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['GW_5_base'],
      ['GW_5_tax'],
      ['GW_5_base'],
      ['GW_5_tax'],
    ]);
    expect(sale.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'pcg_4431',
      null,
      'pcg_4431',
    ]);
    expect(byXmlid(GW_CHART.taxes, 'tva_purchase_5')).toMatchObject({
      amount: '5.0',
      typeTaxUse: 'purchase',
      taxGroupXmlid: 'tax_group_5',
    });
  });

  test('withholding taxes are inactive negative sale taxes with a tax-excluded override', () => {
    for (const [xmlid, amount] of [
      ['tva_withholding_19', '-19.0'],
      ['tva_withholding_10', '-10.0'],
    ] as const) {
      const tax = byXmlid(GW_CHART.taxes, xmlid);
      expect(tax).toMatchObject({
        amount,
        amountType: 'percent',
        typeTaxUse: 'sale',
        active: false,
        priceIncludeOverride: 'tax_excluded',
        fiscalPositionXmlids: [],
        originalTaxXmlids: [],
      });
      expect(tax.repartitionLines.map((line) => line.tagNames)).toEqual([
        [],
        ['GW_withholding'],
        [],
        ['GW_withholding'],
      ]);
      expect(tax.repartitionLines.map((line) => line.accountXmlid)).toEqual([
        null,
        'pcg_4452',
        null,
        'pcg_4452',
      ]);
    }
  });

  test('export/import taxes replace the taxes of their international position', () => {
    const exportTax = byXmlid(GW_CHART.taxes, 'tva_export_0');
    expect(exportTax).toMatchObject({
      name: { en_US: '0% EX' },
      description: { en_US: '0% (export)', fr_FR: '0% (exportation)' },
      amount: '0.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      fiscalPositionXmlids: ['fiscal_position_template_2'],
      originalTaxXmlids: ['tva_sale_10', 'tva_sale_5', 'tva_sale_19'],
    });
    const importTax = byXmlid(GW_CHART.taxes, 'tva_import_0');
    expect(importTax).toMatchObject({
      description: { en_US: '0% (import)', fr_FR: '0% (importation)' },
      typeTaxUse: 'purchase',
      fiscalPositionXmlids: ['fiscal_position_template_2'],
      originalTaxXmlids: ['tva_purchase_19', 'tva_purchase_10'],
    });
    // The import tax has no tag at all: the report's import_base/import_tax
    // expressions therefore match no line (see gwReportUnresolvedTags).
    expect(importTax.repartitionLines.flatMap((line) => line.tagNames)).toEqual([]);
  });

  test('tax groups and fiscal positions keep their translated names and refs', () => {
    expect(GW_CHART.taxGroups).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_5', name: { en_US: 'VAT 5%', fr_FR: 'T.V.A. 5%' } },
      { xmlid: 'tax_group_10', name: { en_US: 'VAT 10%', fr_FR: 'T.V.A. 10%' } },
      { xmlid: 'tax_group_19', name: { en_US: 'VAT 19%', fr_FR: 'T.V.A. 19%' } },
    ]);
    expect(GW_CHART.fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.gw',
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryRef: null,
      },
    ]);
  });

  test('the SYSCEBNL chart mirrors the same taxes with its own ids and accounts', () => {
    expect(GW_SYSCEBNL_CHART.taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_5',
      'syscebnl_tax_group_10',
      'syscebnl_tax_group_19',
    ]);
    const sale5 = byXmlid(GW_SYSCEBNL_CHART.taxes, 'syscebnl_tva_sale_5');
    expect(sale5.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'syscebnl_443',
      null,
      'syscebnl_443',
    ]);
    const purchase19 = byXmlid(GW_SYSCEBNL_CHART.taxes, 'syscebnl_tva_purchase_19');
    expect(purchase19.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'syscebnl_445',
      null,
      'syscebnl_445',
    ]);
    // Both charts share the tag names of the report.
    expect(gwTaxTagNames(GW_SYSCEBNL_CHART)).toEqual(gwTaxTagNames(GW_CHART));
  });
});
