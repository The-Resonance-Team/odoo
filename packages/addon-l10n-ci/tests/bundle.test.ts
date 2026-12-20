import { describe, expect, test } from 'bun:test';

import {
  CI_CHARTS,
  CI_COUNTRY_CODE,
  CI_PROVENANCE,
  CI_TAG_NAMES,
  CiDataError,
  ciBundleCounts,
  ciChart,
  type CiChartBundle,
  type CiChartCode,
  type CiTaxBundleRow,
} from '@odoo/addon-l10n-ci';

const ci = ciChart('ci');
const syscebnl = ciChart('ci_syscebnl');

const tax = (chart: CiChartBundle, xmlid: string): CiTaxBundleRow => {
  const row = chart.taxes.find((candidate) => candidate.xmlid === xmlid);
  if (!row) throw new Error(`missing tax ${xmlid}`);
  return row;
};

const repartition = (row: CiTaxBundleRow) =>
  row.repartitionLines.map((line) => [
    line.repartitionType,
    line.documentType,
    line.factorPercent,
    line.accountXmlid,
    line.tagNames,
  ]);

const thrown = (run: () => unknown): CiDataError => {
  try {
    run();
  } catch (error) {
    return error as CiDataError;
  }
  throw new Error('expected the call to throw');
};

describe('CI chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('provenance is the l10n_ci addon at the pinned commit', () => {
    expect(CI_PROVENANCE.addon).toBe('l10n_ci');
    expect(CI_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(CI_PROVENANCE.sourceFiles).toContain('data/template/account.tax-ci.csv');
  });

  test('carries both chart templates with the source census', () => {
    expect(CI_CHARTS.map((chart) => chart.code)).toEqual(['ci', 'ci_syscebnl']);
    for (const chart of CI_CHARTS) {
      expect(ciBundleCounts(chart)).toEqual({
        taxGroups: 3,
        fiscalPositions: 2,
        taxes: 13,
        repartitionLines: 60,
        tagNames: 16,
        fiscalPositionLinks: 13,
        originalTaxLinks: 4,
      });
    }
  });

  test('an unknown chart code is a typed error', () => {
    const error = thrown(() => ciChart('xx' as unknown as CiChartCode));
    expect(error).toBeInstanceOf(CiDataError);
    expect(error.code).toBe('unknown_chart');
    expect(error.message).toBe('unknown_chart: xx');
  });

  test('tax groups are the three VAT rates with French names', () => {
    expect(ci.taxGroups).toEqual([
      {
        xmlid: 'tax_group_0',
        name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' },
        countryCode: CI_COUNTRY_CODE,
      },
      {
        xmlid: 'tax_group_9',
        name: { en_US: 'VAT 9%', fr_FR: 'T.V.A. 9%' },
        countryCode: CI_COUNTRY_CODE,
      },
      {
        xmlid: 'tax_group_18',
        name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' },
        countryCode: CI_COUNTRY_CODE,
      },
    ]);
    expect(syscebnl.taxGroups.map((group) => group.xmlid)).toEqual([
      'syscebnl_tax_group_0',
      'syscebnl_tax_group_9',
      'syscebnl_tax_group_18',
    ]);
  });

  test('fiscal positions keep their CSV sequence and country', () => {
    expect(ci.fiscalPositions).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryCode: 'CI',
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
    expect(ci.taxes.map((row) => [row.xmlid, row.amount, row.amountType, row.typeTaxUse])).toEqual([
      ['tva_sale_18', '18.0', 'percent', 'sale'],
      ['tva_purchase_18', '18.0', 'percent', 'purchase'],
      ['tva_sale_9', '9.0', 'percent', 'sale'],
      ['tva_purchase_9', '9.0', 'percent', 'purchase'],
      ['tva_export_0', '0.0', 'percent', 'sale'],
      ['tva_import_18', '18.0', 'percent', 'purchase'],
      ['tva_import_9', '9.0', 'percent', 'purchase'],
      ['tva_self_delivery_18', '18.0', 'percent', 'purchase'],
      ['tva_self_delivery_9', '9.0', 'percent', 'purchase'],
      ['tva_exempt_legal_0', '0.0', 'percent', 'sale'],
      ['tva_exempt_conv_0', '0.0', 'percent', 'sale'],
      ['tva_non_impos_0', '0.0', 'percent', 'sale'],
      ['tva_purchase_exempt_0', '0.0', 'percent', 'purchase'],
    ]);
    expect(syscebnl.taxes.map((row) => row.xmlid)).toEqual([
      'syscebnl_tva_sale_18',
      'syscebnl_tva_purchase_18',
      'syscebnl_tva_sale_9',
      'syscebnl_tva_purchase_9',
      'syscebnl_tva_export_0',
      'syscebnl_tva_import_18',
      'syscebnl_tva_import_9',
      'syscebnl_tva_self_delivery_18',
      'syscebnl_tva_self_delivery_9',
      'syscebnl_tva_exempt_legal_0',
      'syscebnl_tva_exempt_conv_0',
      'syscebnl_tva_non_impos_0',
      'syscebnl_tva_purchase_exempt_0',
    ]);
  });

  test('the 18% sale tax repartition is transcribed line by line', () => {
    expect(repartition(tax(ci, 'tva_sale_18'))).toEqual([
      ['base', 'invoice', '100', null, ['base_sale_18']],
      ['tax', 'invoice', '100', 'pcg_4431', ['tax_sale_18']],
      ['base', 'refund', '100', null, ['base_sale_18']],
      ['tax', 'refund', '100', 'pcg_4431', ['tax_sale_18']],
    ]);
  });

  test('the import tax keeps six lines, -100 factors and combined tags', () => {
    const row = tax(ci, 'tva_import_18');
    expect(row.name).toEqual({ en_US: '18% EX' });
    expect(row.description).toEqual({ en_US: '18% (import)', fr_FR: '18% (importation)' });
    expect(row.originalTaxXmlids).toEqual(['tva_purchase_18']);
    expect(row.fiscalPositionXmlids).toEqual(['fiscal_position_template_2']);
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['base_sale_18rc', 'base_purchase']],
      ['tax', 'invoice', '100', 'pcg_4452', ['tax_purchase']],
      ['tax', 'invoice', '-100', 'pcg_4431', ['tax_sale_18']],
      ['base', 'refund', '100', null, ['base_sale_18rc', 'base_purchase']],
      ['tax', 'refund', '100', 'pcg_4452', ['tax_purchase']],
      ['tax', 'refund', '-100', 'pcg_4431', ['tax_sale_18']],
    ]);
  });

  test('self-delivery keeps its six lines, -100 factors and literal invoice label', () => {
    const row = tax(ci, 'tva_self_delivery_18');
    expect(row.name).toEqual({ en_US: '18% SD', fr_FR: '18% LASM' });
    expect(row.description).toEqual({
      en_US: '18% (self delivery)',
      fr_FR: '18% (livraison à soi-même)',
    });
    expect(row.invoiceLabel).toEqual({ en_US: 'False' });
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['base_self_18', 'base_purchase']],
      ['tax', 'invoice', '100', 'pcg_4452', ['tax_purchase']],
      ['tax', 'invoice', '-100', 'pcg_4431', ['tax_self_18']],
      ['base', 'refund', '100', null, ['base_self_18', 'base_purchase']],
      ['tax', 'refund', '100', 'pcg_4452', ['tax_purchase']],
      ['tax', 'refund', '-100', 'pcg_4431', ['tax_self_18']],
    ]);
  });

  test('the 0% export tax maps its original taxes and international position', () => {
    const row = tax(ci, 'tva_export_0');
    expect(row.description).toEqual({ en_US: '0% (export)', fr_FR: '0% (exportation)' });
    expect(row.originalTaxXmlids).toEqual(['tva_sale_9', 'tva_sale_18']);
    expect(row.fiscalPositionXmlids).toEqual(['fiscal_position_template_2']);
    expect(repartition(row)).toEqual([
      ['base', 'invoice', '100', null, ['export']],
      ['tax', 'invoice', '100', null, []],
      ['base', 'refund', '100', null, ['export']],
      ['tax', 'refund', '100', null, []],
    ]);
    expect(tax(ci, 'tva_exempt_legal_0').repartitionLines.map((line) => line.tagNames)).toEqual([
      ['sale_exempt_legal'],
      [],
      ['sale_exempt_legal'],
      [],
    ]);
  });

  test('the SYSCEBNL chart uses its own accounts', () => {
    expect(
      tax(syscebnl, 'syscebnl_tva_sale_18').repartitionLines.map((line) => line.accountXmlid),
    ).toEqual([null, 'syscebnl_443', null, 'syscebnl_443']);
    expect(
      tax(syscebnl, 'syscebnl_tva_self_delivery_18').repartitionLines.map(
        (line) => line.accountXmlid,
      ),
    ).toEqual([null, 'syscebnl_445', 'syscebnl_443', null, 'syscebnl_445', 'syscebnl_443']);
  });

  test('every group, position and original-tax reference resolves inside its chart', () => {
    for (const chart of CI_CHARTS) {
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
    expect(CI_TAG_NAMES).toEqual([
      'base_sale_18',
      'tax_sale_18',
      'base_purchase',
      'tax_purchase',
      'base_sale_9',
      'tax_sale_9',
      'export',
      'base_sale_18rc',
      'base_sale_9rc',
      'base_self_18',
      'tax_self_18',
      'base_self_9',
      'tax_self_9',
      'sale_exempt_legal',
      'sale_exempt_conv',
      'non_taxed',
    ]);
    const known = new Set(CI_TAG_NAMES);
    for (const chart of CI_CHARTS) {
      for (const row of chart.taxes) {
        for (const line of row.repartitionLines) {
          for (const tag of line.tagNames) expect(known.has(tag)).toBe(true);
        }
      }
    }
  });
});
