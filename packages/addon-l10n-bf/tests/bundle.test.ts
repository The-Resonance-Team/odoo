import { describe, expect, test } from 'bun:test';

import {
  BF_CHARTS,
  BF_COUNTRY_CODE,
  BF_TAG_NAMES,
  BfDataError,
  bfBundleCounts,
  bfChart,
  type BfChartBundle,
  type BfChartCode,
  type BfTaxBundleRow,
} from '@odoo/addon-l10n-bf';

const bf = bfChart('bf');
const syscebnl = bfChart('bf_syscebnl');

const tax = (chart: BfChartBundle, xmlid: string): BfTaxBundleRow => {
  const row = chart.taxes.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

const repartition = (row: BfTaxBundleRow) =>
  row.repartitionLines.map((line) => [
    line.repartitionType,
    line.documentType,
    line.factorPercent,
    line.accountXmlid,
    line.tagNames,
  ]);

const thrown = (run: () => unknown): BfDataError => {
  try {
    run();
  } catch (error) {
    return error as BfDataError;
  }
  throw new Error('expected the call to throw');
};

describe('BF chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('carries both chart templates with the source census', () => {
    expect(BF_CHARTS.map((chart) => chart.code)).toEqual(['bf', 'bf_syscebnl']);
    for (const chart of BF_CHARTS) {
      expect(bfBundleCounts(chart)).toEqual({
        taxGroups: 3,
        fiscalPositions: 2,
        taxes: 9,
        repartitionLines: 38,
        tagNames: 11,
        fiscalPositionLinks: 9,
        originalTaxLinks: 4,
      });
    }
  });

  test('an unknown chart code is a typed error', () => {
    const error = thrown(() => bfChart('xx' as unknown as BfChartCode));
    expect(error).toBeInstanceOf(BfDataError);
    expect(error.code).toBe('unknown_chart');
    expect(error.message).toBe('unknown_chart: xx');
  });

  test('tax groups are the three VAT rates with French names', () => {
    expect(bf.taxGroups.map((group) => [group.xmlid, group.name, group.countryCode])).toEqual([
      ['tax_group_0', { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' }, BF_COUNTRY_CODE],
      ['tax_group_10', { en_US: 'VAT 10%', fr_FR: 'T.V.A. 10%' }, BF_COUNTRY_CODE],
      ['tax_group_18', { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' }, BF_COUNTRY_CODE],
    ]);
    expect(syscebnl.taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_10',
      'syscebnl_tax_group_18',
    ]);
  });

  test('fiscal positions keep their CSV sequence and country', () => {
    expect(bf.fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryCode: 'BF',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('tax amounts, amount type and tax use come from the CSV', () => {
    expect(bf.taxes.map((row) => [row.xmlid, row.amount, row.amountType, row.typeTaxUse])).toEqual([
      ['tva_sale_18', '18.0', 'percent', 'sale'],
      ['tva_sale_10', '10.0', 'percent', 'sale'],
      ['tva_sale_self_18', '18.0', 'percent', 'sale'],
      ['tva_purchase_18', '18.0', 'percent', 'purchase'],
      ['tva_purchase_10', '10.0', 'percent', 'purchase'],
      ['tva_export_0', '0.0', 'percent', 'sale'],
      ['tva_import_0', '0.0', 'percent', 'purchase'],
      ['tva_exempt_0', '0.0', 'percent', 'sale'],
      ['tva_purchase_exempt_0', '0.0', 'percent', 'purchase'],
    ]);
    expect(
      bf.taxes.filter((row) => row.taxGroupXmlid === 'tax_group_18').map((row) => row.xmlid),
    ).toEqual(['tva_sale_18', 'tva_sale_self_18', 'tva_purchase_18']);
  });

  test('the 18% sale tax repartition is transcribed line by line', () => {
    expect(repartition(tax(bf, 'tva_sale_18'))).toEqual([
      ['base', 'invoice', '100', null, ['BF_01', 'BF_15_base']],
      ['tax', 'invoice', '100', 'pcg_4431', ['BF_15_tax']],
      ['base', 'refund', '100', null, ['BF_01', 'BF_15_base']],
      ['tax', 'refund', '100', 'pcg_4431', ['BF_25']],
    ]);
  });

  test('self-delivery keeps its six lines, -100 factors and "False" invoice label', () => {
    const row = tax(bf, 'tva_sale_self_18');
    expect(row.invoiceLabel).toEqual({ en_US: 'False' });
    expect(row.name).toEqual({ en_US: '18% SD', fr_FR: '18% LASM' });
    expect(row.description).toEqual({
      en_US: '18% Self-delivery',
      fr_FR: '18% Livraison à soi-même',
    });
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['BF_02', 'BF_15_base']],
      ['tax', 'invoice', '-100', 'pcg_4452', ['BF_20']],
      ['tax', 'invoice', '100', 'pcg_4431', ['BF_15_tax']],
      ['base', 'refund', '100', null, ['BF_02', 'BF_15_base']],
      ['tax', 'refund', '-100', 'pcg_4452', ['BF_25']],
      ['tax', 'refund', '100', 'pcg_4431', ['BF_20']],
    ]);
  });

  test('the 0% export tax maps its original taxes and international position', () => {
    const row = tax(bf, 'tva_export_0');
    expect(row.description).toEqual({ en_US: '0% (export)', fr_FR: '0% (exportation)' });
    expect(row.originalTaxXmlids).toEqual(['tva_sale_10', 'tva_sale_18']);
    expect(row.fiscalPositionXmlids).toEqual(['fiscal_position_template_2']);
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['BF_11']],
      ['tax', 'invoice', '100', null, []],
      ['base', 'refund', '100', null, ['BF_11']],
      ['tax', 'refund', '100', null, []],
    ]);
    expect(tax(bf, 'tva_import_0').originalTaxXmlids).toEqual([
      'tva_purchase_18',
      'tva_purchase_10',
    ]);
  });

  test('the SYSCEBNL chart uses its own accounts and tax ids', () => {
    expect(syscebnl.taxes.map((row) => row.xmlid)).toEqual([
      'syscebnl_tva_sale_18',
      'syscebnl_tva_sale_10',
      'syscebnl_tva_sale_self_18',
      'syscebnl_tva_purchase_18',
      'syscebnl_tva_purchase_10',
      'syscebnl_tva_export_0',
      'syscebnl_tva_import_0',
      'syscebnl_tva_exempt_0',
      'syscebnl_tva_purchase_exempt_0',
    ]);
    expect(
      tax(syscebnl, 'syscebnl_tva_sale_18').repartitionLines.map((line) => line.accountXmlid),
    ).toEqual([null, 'syscebnl_443', null, 'syscebnl_443']);
    expect(
      tax(syscebnl, 'syscebnl_tva_sale_self_18').repartitionLines.map((line) => line.accountXmlid),
    ).toEqual([null, 'syscebnl_445', 'syscebnl_443', null, 'syscebnl_445', 'syscebnl_443']);
  });

  test('every group, position and original-tax reference resolves inside its chart', () => {
    for (const chart of BF_CHARTS) {
      const groupIds = new Set(chart.taxGroups.map((row) => row.xmlid));
      const positionIds = new Set(chart.fiscalPositions.map((row) => row.xmlid));
      const taxIds = new Set(chart.taxes.map((row) => row.xmlid));
      for (const row of chart.taxes) {
        if (row.taxGroupXmlid !== null) expect(groupIds.has(row.taxGroupXmlid)).toBe(true);
        for (const position of row.fiscalPositionXmlids)
          expect(positionIds.has(position)).toBe(true);
        for (const original of row.originalTaxXmlids) expect(taxIds.has(original)).toBe(true);
      }
    }
  });

  test('the tag inventory is the distinct repartition tag names', () => {
    expect(BF_TAG_NAMES).toEqual([
      'BF_01',
      'BF_02',
      'BF_04',
      'BF_11',
      'BF_13',
      'BF_15_base',
      'BF_15_tax',
      'BF_16_base',
      'BF_16_tax',
      'BF_20',
      'BF_25',
    ]);
    const known = new Set(BF_TAG_NAMES);
    for (const chart of BF_CHARTS) {
      for (const row of chart.taxes) {
        for (const line of row.repartitionLines) {
          for (const tag of line.tagNames) expect(known.has(tag)).toBe(true);
        }
      }
    }
  });
});
