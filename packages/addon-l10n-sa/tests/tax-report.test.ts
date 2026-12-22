import { describe, expect, test } from 'bun:test';

import {
  SA_TAX_REPORTS,
  SA_VAT_REPORT,
  SA_WITHHOLDING_REPORT,
  aggregationLineCodesOfExpression,
  missingReportLineCodes,
  missingTaxTags,
  saReportAggregationLineCodes,
  saReportTaxTagNames,
  saTaxTagNames,
  taxTagNameOfExpression,
  type SaReportLine,
} from '@odoo/addon-l10n-sa';

// Transcribed from odoo-old/addons/l10n_sa/data/account_tax_report_data.xml
// and account_tax_report_withholding_data.xml (Odoo 20 @ 67611077d3ee).
const line = (reportLines: readonly SaReportLine[], code: string) => {
  const row = reportLines.find((l) => l.code === code);
  if (!row) throw new Error(`missing line ${code}`);
  return row;
};

describe('SA tax report structure (account.report data)', () => {
  test('both reports target Saudi Arabia under the generic tax report', () => {
    expect(SA_TAX_REPORTS.map((report) => report.xmlid)).toEqual([
      'tax_report_vat_filing',
      'tax_report_withholding_tax',
    ]);
    for (const report of SA_TAX_REPORTS) {
      expect(report.countryXmlid).toBe('base.sa');
      expect(report.countryCode).toBe('SA');
      expect(report.rootReportXmlid).toBe('account.generic_tax_report');
      expect(report.allowForeignVat).toBe(true);
      expect(report.availabilityCondition).toBe('country');
    }
  });

  test('the VAT Return has two columns and eighteen lines', () => {
    expect(SA_VAT_REPORT.name).toBe('VAT Return');
    expect(SA_VAT_REPORT.sequence).toBe(10);
    expect(
      SA_VAT_REPORT.columns.map((column) => [column.name, column.expressionLabel, column.sequence]),
    ).toEqual([
      ['Amount', 'base', 20],
      ['VAT Amount', 'tax', 30],
    ]);
    expect(SA_VAT_REPORT.lines).toHaveLength(18);
    expect(SA_VAT_REPORT.lines[0]?.sequence).toBe(40);
    expect(SA_VAT_REPORT.lines[17]?.sequence).toBe(210);
    expect(SA_VAT_REPORT.lines.flatMap((l) => l.expressions)).toHaveLength(22);
  });

  test('the Withholding Return has two columns and twenty-five lines', () => {
    expect(SA_WITHHOLDING_REPORT.name).toBe('Withholding Return');
    expect(SA_WITHHOLDING_REPORT.sequence).toBeNull();
    expect(
      SA_WITHHOLDING_REPORT.columns.map((column) => [column.name, column.expressionLabel]),
    ).toEqual([
      ['Base', 'base'],
      ['Tax', 'tax'],
    ]);
    expect(SA_WITHHOLDING_REPORT.lines).toHaveLength(25);
    expect(SA_WITHHOLDING_REPORT.lines.flatMap((l) => l.expressions)).toHaveLength(50);
  });

  test('VAT Return formulas are verbatim', () => {
    expect(line(SA_VAT_REPORT.lines, 'sa_1').expressions.map((e) => [e.engine, e.formula])).toEqual(
      [
        ['tax_tags', '-1(B)'],
        ['tax_tags', '-1(T)'],
      ],
    );
    expect(line(SA_VAT_REPORT.lines, 'sa_6').expressions.map((e) => e.formula)).toEqual([
      'sa_1.base + sa_2.base + sa_3.base + sa_4.base + sa_5.base',
      'sa_1.tax',
    ]);
    expect(line(SA_VAT_REPORT.lines, 'sa_13').expressions[0]?.formula).toBe('sa_6.tax - sa_12.tax');
    expect(line(SA_VAT_REPORT.lines, 'sa_16').expressions[0]?.formula).toBe(
      'sa_13.tax + sa_14.tax + sa_15.tax',
    );
  });

  test('the withholding lines nest gross and deducted under each rate', () => {
    const parent = line(SA_WITHHOLDING_REPORT.lines, 'sa_1w');
    expect(parent.foldability).toBe('foldable');
    expect(parent.expressions.map((e) => e.formula)).toEqual([
      'sa_1w_g.base + sa_1w_d.base',
      'sa_1w_g.tax + sa_1w_d.tax',
    ]);
    const children = SA_WITHHOLDING_REPORT.lines.filter((l) => l.parentXmlid === parent.xmlid);
    expect(children.map((l) => l.code)).toEqual(['sa_1w_g', 'sa_1w_d']);
    expect(children.map((l) => l.foldability)).toEqual(['always_unfolded', 'always_unfolded']);
    expect(line(SA_WITHHOLDING_REPORT.lines, 'sa_9w').expressions[0]?.formula).toBe(
      'sa_1w.base + sa_2w.base + sa_3w.base + sa_4w.base + sa_5w.base + sa_6w.base + sa_7w.base + sa_8w.base',
    );
  });

  test('foldability follows _compute_foldability for this data', () => {
    // A header line with neither children nor expressions.
    expect(SA_VAT_REPORT.lines[0]?.foldability).toBe('always_unfolded');
    // Aggregation lines cannot be folded.
    expect(line(SA_VAT_REPORT.lines, 'sa_6').foldability).toBe('never_unfolded');
    // A parent with children is always unfolded, the explicit XML value wins otherwise.
    expect(line(SA_WITHHOLDING_REPORT.lines, 'sa_1w_g').foldability).toBe('always_unfolded');
  });
});

describe('report formula references', () => {
  test('tax tags are normalized and aggregation terms parsed', () => {
    expect(taxTagNameOfExpression(line(SA_VAT_REPORT.lines, 'sa_1').expressions[1]!)).toBe('1(T)');
    expect(
      taxTagNameOfExpression(line(SA_WITHHOLDING_REPORT.lines, 'sa_1w_g').expressions[1]!),
    ).toBe('1(T)_W_G');
    expect(taxTagNameOfExpression(line(SA_VAT_REPORT.lines, 'sa_13').expressions[0]!)).toBeNull();
    expect(
      aggregationLineCodesOfExpression(line(SA_VAT_REPORT.lines, 'sa_16').expressions[0]!),
    ).toEqual(['sa_13', 'sa_14', 'sa_15']);
  });

  test('every referenced aggregation line exists in its report', () => {
    expect(missingReportLineCodes(SA_VAT_REPORT)).toEqual([]);
    expect(missingReportLineCodes(SA_WITHHOLDING_REPORT)).toEqual([]);
    expect(saReportAggregationLineCodes()).toContain('sa_6');
    expect(saReportAggregationLineCodes()).toContain('sa_1w');
  });

  test('the reports read 48 tax tags: the 46 of the tax bundle plus 14(T) and 15(T)', () => {
    expect(saReportTaxTagNames()).toHaveLength(48);
    expect(missingTaxTags(saTaxTagNames())).toEqual(['14(T)', '15(T)']);
  });
});
