import { describe, expect, test } from 'bun:test';

import {
  BJ_CHARTS,
  BJ_COUNTRY_CODE,
  BJ_TAG_NAMES,
  BjDataError,
  bjBundleCounts,
  bjChart,
  type BjChartBundle,
  type BjChartCode,
  type BjTaxBundleRow,
} from '@odoo/addon-l10n-bj';

const bj = bjChart('bj');
const syscebnl = bjChart('bj_syscebnl');

const tax = (chart: BjChartBundle, xmlid: string): BjTaxBundleRow => {
  const row = chart.taxes.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

const repartition = (row: BjTaxBundleRow) =>
  row.repartitionLines.map((line) => [
    line.repartitionType,
    line.documentType,
    line.factorPercent,
    line.accountXmlid,
    line.tagNames,
  ]);

const thrown = (run: () => unknown): BjDataError => {
  try {
    run();
  } catch (error) {
    return error as BjDataError;
  }
  throw new Error('expected the call to throw');
};

describe('BJ chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('carries both chart templates with the source census', () => {
    expect(BJ_CHARTS.map((chart) => chart.code)).toEqual(['bj', 'bj_syscebnl']);
    for (const chart of BJ_CHARTS) {
      expect(bjBundleCounts(chart)).toEqual({
        taxGroups: 2,
        fiscalPositions: 2,
        taxes: 10,
        repartitionLines: 42,
        tagNames: 8,
        fiscalPositionLinks: 10,
        originalTaxLinks: 5,
      });
    }
  });

  test('an unknown chart code is a typed error', () => {
    const error = thrown(() => bjChart('xx' as unknown as BjChartCode));
    expect(error).toBeInstanceOf(BjDataError);
    expect(error.code).toBe('unknown_chart');
    expect(error.message).toBe('unknown_chart: xx');
  });

  test('tax groups are the two VAT rates with French names', () => {
    expect(bj.taxGroups.map((group) => [group.xmlid, group.name, group.countryCode])).toEqual([
      ['tax_group_0', { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' }, BJ_COUNTRY_CODE],
      ['tax_group_18', { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' }, BJ_COUNTRY_CODE],
    ]);
    expect(syscebnl.taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_18',
    ]);
  });

  test('fiscal positions keep their CSV sequence and country', () => {
    expect(bj.fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryCode: 'BJ',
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
    expect(syscebnl.fiscalPositions.map((position) => position.xmlid)).toEqual([
      'syscebnl_fiscal_position_template_1',
      'syscebnl_fiscal_position_template_2',
    ]);
  });

  test('tax amounts, amount type and tax use come from the CSV', () => {
    expect(bj.taxes.map((row) => [row.xmlid, row.amount, row.amountType, row.typeTaxUse])).toEqual([
      ['tva_sale_18', '18.0', 'percent', 'sale'],
      ['tva_sale_service_18', '18.0', 'percent', 'sale'],
      ['tva_sale_self_18', '18.0', 'percent', 'none'],
      ['tva_purchase_18', '18.0', 'percent', 'purchase'],
      ['tva_purchase_asset_18', '18.0', 'percent', 'purchase'],
      ['tva_export_0', '0.0', 'percent', 'sale'],
      ['tva_export_exempt_0', '0.0', 'percent', 'sale'],
      ['tva_import_0', '0.0', 'percent', 'purchase'],
      ['tva_exempt_0', '0.0', 'percent', 'sale'],
      ['tva_purchase_exempt_0', '0.0', 'percent', 'purchase'],
    ]);
    expect(
      bj.taxes.filter((row) => row.taxGroupXmlid === 'tax_group_18').map((row) => row.xmlid),
    ).toEqual([
      'tva_sale_18',
      'tva_sale_service_18',
      'tva_sale_self_18',
      'tva_purchase_18',
      'tva_purchase_asset_18',
    ]);
  });

  test('the 18% sale tax repartition is transcribed line by line', () => {
    expect(repartition(tax(bj, 'tva_sale_18'))).toEqual([
      ['base', 'invoice', '100', null, ['BJ_4']],
      ['tax', 'invoice', '100', 'pcg_4431', ['BJ_13']],
      ['base', 'refund', '100', null, ['BJ_4']],
      ['tax', 'refund', '100', 'pcg_4431', ['BJ_13']],
    ]);
  });

  test('self-delivery keeps its six lines and -100 factors', () => {
    const row = tax(bj, 'tva_sale_self_18');
    expect(row.name).toEqual({ en_US: '18% SD', fr_FR: '18% LASM' });
    expect(row.description).toEqual({
      en_US: '18% Self-delivery',
      fr_FR: '18% Livraison à soi-même',
    });
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['BJ_5']],
      ['tax', 'invoice', '100', 'pcg_4431', ['BJ_13']],
      ['tax', 'invoice', '-100', 'pcg_4452', ['BJ_8']],
      ['base', 'refund', '100', null, ['BJ_5']],
      ['tax', 'refund', '100', 'pcg_4431', ['BJ_13']],
      ['tax', 'refund', '-100', 'pcg_4452', ['BJ_8']],
    ]);
  });

  test('the 0% export tax maps its original taxes and international position', () => {
    const row = tax(bj, 'tva_export_0');
    expect(row.description).toEqual({ en_US: '0% (export)', fr_FR: '0% (exportation)' });
    expect(row.originalTaxXmlids).toEqual(['tva_sale_service_18', 'tva_sale_18']);
    expect(row.fiscalPositionXmlids).toEqual(['fiscal_position_template_2']);
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['BJ_2']],
      ['tax', 'invoice', '100', null, []],
      ['base', 'refund', '100', null, ['BJ_2']],
      ['tax', 'refund', '100', null, []],
    ]);
    expect(tax(bj, 'tva_import_0').originalTaxXmlids).toEqual([
      'tva_purchase_18',
      'tva_purchase_asset_18',
    ]);
    expect(tax(bj, 'tva_export_exempt_0').invoiceLabel).toEqual({ en_US: 'False' });
  });

  test('the SYSCEBNL chart uses its own accounts and tax ids', () => {
    expect(syscebnl.taxes.map((row) => row.xmlid)).toEqual([
      'syscebnl_tva_sale_18',
      'syscebnl_tva_sale_service_18',
      'syscebnl_tva_sale_self_18',
      'syscebnl_tva_purchase_18',
      'syscebnl_tva_purchase_asset_18',
      'syscebnl_tva_export_0',
      'syscebnl_tva_export_exempt_0',
      'syscebnl_tva_import_0',
      'syscebnl_tva_exempt_0',
      'syscebnl_tva_purchase_exempt_0',
    ]);
    expect(
      tax(syscebnl, 'syscebnl_tva_sale_18').repartitionLines.map((line) => line.accountXmlid),
    ).toEqual([null, 'syscebnl_443', null, 'syscebnl_443']);
    expect(
      tax(syscebnl, 'syscebnl_tva_sale_self_18').repartitionLines.map((line) => line.accountXmlid),
    ).toEqual([null, 'syscebnl_443', 'syscebnl_445', null, 'syscebnl_443', 'syscebnl_445']);
  });

  test('every group, position and original-tax reference resolves inside its chart', () => {
    for (const chart of BJ_CHARTS) {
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
    expect(BJ_TAG_NAMES).toEqual(['BJ_4', 'BJ_13', 'BJ_5', 'BJ_8', 'BJ_9', 'BJ_2', 'BJ_3', 'BJ_1']);
    const known = new Set(BJ_TAG_NAMES);
    for (const chart of BJ_CHARTS) {
      for (const row of chart.taxes) {
        for (const line of row.repartitionLines) {
          for (const tag of line.tagNames) expect(known.has(tag)).toBe(true);
        }
      }
    }
  });
});
