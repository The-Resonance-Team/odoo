import { describe, expect, test } from 'bun:test';

import {
  GW_CHART,
  GW_SYSCEBNL_CHART,
  GW_TAX_REPORT,
  gwReportLineCodes,
  gwReportTaxTags,
  gwReportUnresolvedTags,
  type GwReportLine,
} from '@odoo/addon-l10n-gw';

const line = (code: string): GwReportLine => {
  const found = GW_TAX_REPORT.lines.find((row) => row.code === code);
  if (!found) throw new Error(`missing report line ${code}`);
  return found;
};

const LINE_CODES = [
  'GW_SALES',
  'GW_TAXABLE_19',
  'GW_TAXABLE_10',
  'GW_SIMPLIFIED',
  'GW_EXPORT',
  'GW_SALE_EXEMPT',
  'GW_VAT_DEDUCT',
  'GW_PURC_TAXABLE',
  'GW_IMPORT',
  'GW_PURC_EXEMPT',
  'GW_WITHHOLDING',
  'GW_NET',
  'GW_VAT_CREDIT',
  'GW_VAT_TO_PAY',
];

describe('GW VAT report structure (l10n_gw account_tax_report_data.xml)', () => {
  test('the report header names the GW VAT report under the generic tax report', () => {
    expect(GW_TAX_REPORT.report).toEqual({
      xmlid: 'account_tax_report_gw',
      name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.gw',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 0,
    });
  });

  test('two columns Base and Tax, both monetary and unsequenced', () => {
    expect(GW_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_gw_balance',
        name: { en_US: 'Base', fr_FR: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
        sequence: 0,
      },
      {
        xmlid: 'account_tax_report_gw_tax',
        name: { en_US: 'Tax', fr_FR: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
        sequence: 0,
      },
    ]);
  });

  test('14 lines in document order, every sequence 0 (the XML root has no auto_sequence)', () => {
    expect(GW_TAX_REPORT.lines.map((row) => row.code)).toEqual(LINE_CODES);
    expect(GW_TAX_REPORT.lines.every((row) => row.sequence === 0)).toBe(true);
  });

  test('hierarchy levels are the stored compute: explicit 0 roots, 3 under them, 1 for a lone root', () => {
    expect(GW_TAX_REPORT.lines.map((row) => [row.code, row.hierarchyLevel])).toEqual([
      ['GW_SALES', 0],
      ['GW_TAXABLE_19', 3],
      ['GW_TAXABLE_10', 3],
      ['GW_SIMPLIFIED', 3],
      ['GW_EXPORT', 3],
      ['GW_SALE_EXEMPT', 3],
      ['GW_VAT_DEDUCT', 0],
      ['GW_PURC_TAXABLE', 3],
      ['GW_IMPORT', 3],
      ['GW_PURC_EXEMPT', 3],
      ['GW_WITHHOLDING', 1],
      ['GW_NET', 0],
      ['GW_VAT_CREDIT', 3],
      ['GW_VAT_TO_PAY', 3],
    ]);
    expect(line('GW_TAXABLE_19').parentXmlid).toBe('account_tax_report_line_gw_sales');
    expect(line('GW_VAT_CREDIT').parentXmlid).toBe('account_tax_report_line_gw_net');
    expect(line('GW_SALES').parentXmlid).toBeNull();
    expect(line('GW_WITHHOLDING').parentXmlid).toBeNull();
  });

  test('foldability: only the two aggregation leaves are never unfolded', () => {
    const never = GW_TAX_REPORT.lines.filter((row) => row.foldability === 'never_unfolded');
    expect(never.map((row) => row.code)).toEqual(['GW_VAT_CREDIT', 'GW_VAT_TO_PAY']);
    expect(GW_TAX_REPORT.lines.every((row) => row.foldability !== 'foldable')).toBe(true);
    expect(line('GW_SALES').foldability).toBe('always_unfolded');
    expect(line('GW_TAXABLE_19').foldability).toBe('always_unfolded');
  });

  test('21 expressions with verbatim formulas and the two if_above subformulas', () => {
    expect(GW_TAX_REPORT.lines.reduce((n, row) => n + row.expressions.length, 0)).toBe(21);
    const aggregation = GW_TAX_REPORT.lines.flatMap((row) =>
      row.expressions
        .filter((expression) => expression.engine === 'aggregation')
        .map((expression) => expression.formula),
    );
    expect(aggregation).toEqual([
      'GW_TAXABLE_19.base + GW_TAXABLE_10.base + GW_EXPORT.base + GW_SALE_EXEMPT.base + GW_SIMPLIFIED.base',
      'GW_TAXABLE_19.tax + GW_TAXABLE_10.tax + GW_SIMPLIFIED.tax',
      'GW_PURC_TAXABLE.base + GW_IMPORT.base + GW_PURC_EXEMPT.base',
      'GW_PURC_TAXABLE.tax',
      'GW_VAT_CREDIT.tax + GW_VAT_TO_PAY.tax',
      'GW_VAT_DEDUCT.tax - GW_SALES.tax',
      'GW_SALES.tax - GW_VAT_DEDUCT.tax',
    ]);
    expect(line('GW_VAT_CREDIT').expressions[0]?.subformula).toBe('if_above(EUR(0))');
    expect(line('GW_VAT_TO_PAY').expressions[0]?.subformula).toBe('if_above(EUR(0))');
    const withSubformula = GW_TAX_REPORT.lines.flatMap((row) =>
      row.expressions.filter((expression) => expression.subformula !== null),
    );
    expect(withSubformula).toHaveLength(2);
    for (const expression of GW_TAX_REPORT.lines.flatMap((row) => row.expressions)) {
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.carryoverTarget).toBeNull();
    }
  });

  test('tax_tags formulas keep their sign and read 14 distinct tags', () => {
    const formulas = GW_TAX_REPORT.lines.flatMap((row) =>
      row.expressions
        .filter((expression) => expression.engine === 'tax_tags')
        .map((expression) => expression.formula),
    );
    expect(formulas).toEqual([
      '-base_19',
      '-tax_19',
      '-base_10',
      '-tax_10',
      '-GW_5_base',
      '-GW_5_tax',
      '-export',
      '-sale_exempt',
      'purc_base',
      'purc_tax',
      'import_base',
      'import_tax',
      'purc_exempt',
      '-GW_withholding',
    ]);
    expect(gwReportTaxTags()).toEqual([
      'base_19',
      'tax_19',
      'base_10',
      'tax_10',
      'GW_5_base',
      'GW_5_tax',
      'export',
      'sale_exempt',
      'purc_base',
      'purc_tax',
      'import_base',
      'import_tax',
      'purc_exempt',
      'GW_withholding',
    ]);
  });

  test('every aggregation reference names a line of the report', () => {
    const codes = new Set(GW_TAX_REPORT.lines.map((row) => row.code));
    for (const code of gwReportLineCodes()) expect(codes.has(code)).toBe(true);
    expect(gwReportLineCodes()).toEqual([
      'GW_TAXABLE_19',
      'GW_TAXABLE_10',
      'GW_EXPORT',
      'GW_SALE_EXEMPT',
      'GW_SIMPLIFIED',
      'GW_PURC_TAXABLE',
      'GW_IMPORT',
      'GW_PURC_EXEMPT',
      'GW_VAT_CREDIT',
      'GW_VAT_TO_PAY',
      'GW_VAT_DEDUCT',
      'GW_SALES',
    ]);
  });

  test('the report reads import_base/import_tax that no GW tax produces', () => {
    expect(gwReportUnresolvedTags(GW_CHART)).toEqual(['import_base', 'import_tax']);
    expect(gwReportUnresolvedTags(GW_SYSCEBNL_CHART)).toEqual(['import_base', 'import_tax']);
  });
});
