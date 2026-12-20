import { describe, expect, test } from 'bun:test';

import {
  GA_TAX_BUNDLE,
  gaChartBundle,
  gaTax,
  gaTaxTagNames,
  type GaChartBundle,
  type GaChartName,
} from '@odoo/addon-l10n-ga';

const CHARTS: readonly GaChartName[] = ['ga', 'ga_syscebnl'];

const taxByXmlid = (chart: GaChartBundle, xmlid: string) => {
  const tax = chart.taxes.find((candidate) => candidate.xmlid === xmlid);
  if (!tax) throw new Error(`missing tax ${xmlid}`);
  return tax;
};

describe('Gabon tax bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('both chart templates carry the same pinned counts', () => {
    expect(GA_TAX_BUNDLE.charts.map((chart) => chart.name)).toEqual(['ga', 'ga_syscebnl']);
    for (const chart of GA_TAX_BUNDLE.charts) {
      expect(chart.counts).toEqual({
        taxGroups: 8,
        fiscalPositions: 2,
        taxes: 23,
        groupTaxes: 7,
        percentTaxes: 16,
        repartitionLines: 70,
        tagNames: 49,
        fiscalPositionLinks: 23,
        childTaxLinks: 14,
        originalTaxLinks: 6,
      });
    }
  });

  test('ga tax groups: 8 groups with English and French names', () => {
    const groups = gaChartBundle('ga').taxGroups;
    expect(groups.map((group) => group.xmlid)).toEqual([
      'tax_group_0',
      'tax_group_6',
      'tax_group_11',
      'tax_group_19',
      'tax_group_1',
      'tax_group_5',
      'tax_group_10',
      'tax_group_18',
    ]);
    expect(groups[3]?.name).toEqual({ en_US: 'Tax 19%', fr_FR: 'Taxe 19%' });
    // The source CSV says "CSS 5%" for the 1% group; kept verbatim.
    expect(groups[4]?.name).toEqual({ en_US: 'CSS 1%', fr_FR: 'CSS 5%' });
    for (const group of groups) expect(group.countryCode).toBe('GA');
  });

  test('ga fiscal positions: National (GA, seq 1) and International (no country, seq 3)', () => {
    expect(gaChartBundle('ga').fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: 'GA',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('the 19% sale tax is a group of 18% VAT + 1% CSS', () => {
    const chart = gaChartBundle('ga');
    const tax = taxByXmlid(chart, 'tva_sale_19');
    expect(tax.amountType).toBe('group');
    expect(tax.amount).toBeNull();
    expect(tax.taxGroupXmlid).toBe('tax_group_19');
    expect(tax.childrenTaxXmlids).toEqual(['tva_sale_18', 'css_sale_1']);
    expect(tax.description).toEqual({ en_US: '18% VAT + 1% CSS', fr_FR: '18% TVA + 1% CSS' });
    const rate = tax.childrenTaxXmlids.reduce(
      (sum, child) => sum + Number(taxByXmlid(chart, child).amount),
      0,
    );
    expect(rate).toBe(19);
  });

  test('every group tax composes to its advertised rate', () => {
    for (const chart of GA_TAX_BUNDLE.charts) {
      const groups = chart.taxes.filter((tax) => tax.amountType === 'group');
      expect(groups).toHaveLength(7);
      for (const group of groups) {
        const rate = group.childrenTaxXmlids.reduce(
          (sum, child) => sum + Number(taxByXmlid(chart, child).amount),
          0,
        );
        expect(rate).toBe(Number.parseFloat(group.name.en_US ?? ''));
      }
    }
  });

  test('percent taxes keep amount, use and Odoo defaults', () => {
    const chart = gaChartBundle('ga');
    const vat18 = taxByXmlid(chart, 'tva_sale_18');
    expect(vat18.amount).toBe('18.0');
    expect(vat18.amountType).toBe('percent');
    expect(vat18.typeTaxUse).toBe('sale');
    expect(vat18.active).toBe(false);
    expect(vat18.taxGroupXmlid).toBe('tax_group_18');
    expect(vat18.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['GA_base_3_18'],
      ['GA_tax_3_18'],
      ['GA_base_3_18'],
      ['GA_tax_3_18'],
    ]);
    expect(vat18.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'pcg_4431',
      null,
      'pcg_4431',
    ]);
  });

  test('the self-delivery 18% tax splits its tax repartition and reuses refund base tags', () => {
    const lasm = taxByXmlid(gaChartBundle('ga'), 'tva_lasm_18');
    expect(lasm.repartitionLines).toHaveLength(6);
    expect(lasm.repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '-100',
      '100',
      '100',
      '-100',
      '100',
    ]);
    expect(lasm.repartitionLines[3]?.tagNames).toEqual(['GA_base_5b_18', 'GA_css_other']);
    expect(lasm.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'pcg_4431',
      'pcg_4452',
      null,
      'pcg_4431',
      'pcg_4452',
    ]);
  });

  test('export and import 0% taxes reverse the domestic taxes in the International position', () => {
    const chart = gaChartBundle('ga');
    const exportTax = taxByXmlid(chart, 'tva_export_0');
    expect(exportTax.amount).toBe('0.0');
    expect(exportTax.amountType).toBe('percent');
    expect(exportTax.originalTaxXmlids).toEqual(['tva_sale_6', 'tva_sale_19', 'tva_sale_11']);
    expect(exportTax.fiscalPositionXmlids).toEqual(['fiscal_position_template_2']);
    expect(exportTax.repartitionLines[0]?.tagNames).toEqual(['GA_export']);
    const importTax = taxByXmlid(chart, 'tva_import_0');
    expect(importTax.typeTaxUse).toBe('purchase');
    expect(importTax.originalTaxXmlids).toEqual([
      'tva_purchase_6',
      'tva_purchase_11',
      'tva_purchase_19',
    ]);
  });

  test('every tax and child/original/fiscal-position reference resolves inside its chart', () => {
    for (const chart of CHARTS) {
      const bundle = gaChartBundle(chart);
      const taxIds = new Set(bundle.taxes.map((tax) => tax.xmlid));
      const groupIds = new Set(bundle.taxGroups.map((group) => group.xmlid));
      const positionIds = new Set(bundle.fiscalPositions.map((position) => position.xmlid));
      for (const tax of bundle.taxes) {
        expect(tax.taxGroupXmlid === null || groupIds.has(tax.taxGroupXmlid)).toBe(true);
        for (const child of tax.childrenTaxXmlids) expect(taxIds.has(child)).toBe(true);
        for (const original of tax.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
        for (const position of tax.fiscalPositionXmlids) {
          expect(positionIds.has(position)).toBe(true);
        }
      }
    }
  });

  test('ga and ga_syscebnl share the same 23 tag names', () => {
    const ga = gaTaxTagNames('ga');
    expect(new Set(ga).size).toBe(23);
    expect(new Set(gaTaxTagNames('ga_syscebnl'))).toEqual(new Set(ga));
  });

  test('ga_syscebnl mirrors ga with its own tax and group xmlids', () => {
    const chart = gaChartBundle('ga_syscebnl');
    const sale19 = taxByXmlid(chart, 'syscebnl_tva_sale_19');
    expect(sale19.childrenTaxXmlids).toEqual(['syscebnl_tva_sale_18', 'css_sale_1']);
    expect(sale19.taxGroupXmlid).toBe('syscebnl_tax_group_19');
    expect(taxByXmlid(chart, 'syscebnl_tva_sale_18').amount).toBe('18.0');
    expect(taxByXmlid(chart, 'syscebnl_tva_export_0').originalTaxXmlids).toEqual([
      'syscebnl_tva_sale_6',
      'syscebnl_tva_sale_19',
      'syscebnl_tva_sale_11',
    ]);
  });

  test('gaTax looks up one tax and rejects an unknown chart', () => {
    expect(gaTax('ga', 'css_sale_1')?.amount).toBe('1.0');
    expect(gaTax('ga', 'nope')).toBeUndefined();
  });
});
