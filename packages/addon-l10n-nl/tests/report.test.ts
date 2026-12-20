import { describe, expect, test } from 'bun:test';

import {
  flattenNlTaxReportLines,
  NL_REPORT_COUNTS,
  NL_TAXES,
  NL_TAX_REPORT,
  nlAggregationTerms,
  nlTaxReportLine,
  nlTaxTagExpressions,
  normalizeNlTaxTagName,
  parseNlAggregationFormula,
  parseNlTaxTagFormula,
} from '@odoo/addon-l10n-nl';

describe('NL VAT report structure (account_tax_report_data.xml)', () => {
  test('pins the record counts', () => {
    expect(NL_REPORT_COUNTS).toEqual({
      columns: 2,
      lines: 26,
      expressions: 36,
      taxTagExpressions: 25,
      aggregationExpressions: 11,
    });
  });

  test('reads the report header and columns', () => {
    expect(NL_TAX_REPORT.xmlid).toBe('tax_report');
    expect(NL_TAX_REPORT.name).toEqual({
      en_US: 'Tax Report',
      nl: 'Belastingrapport',
      de: 'Steuerbericht',
    });
    expect(NL_TAX_REPORT.rootReportXmlid).toBe('account.generic_tax_report');
    expect(NL_TAX_REPORT.countryCode).toBe('NL');
    expect(NL_TAX_REPORT.allowForeignVat).toBe(true);
    expect(NL_TAX_REPORT.availabilityCondition).toBe('country');
    expect(NL_TAX_REPORT.integerRounding).toBe('DOWN');
    expect(NL_TAX_REPORT.sequence).toBe(0);
    expect(
      NL_TAX_REPORT.columns.map((column) => [
        column.xmlid,
        column.expressionLabel,
        column.sequence,
      ]),
    ).toEqual([
      ['tax_report_base', 'base', 10],
      ['tax_report_tax', 'tax', 20],
    ]);
  });

  test('keeps the XML line order and Odoo auto_sequence values', () => {
    expect(flattenNlTaxReportLines().map((entry) => entry.line.code)).toEqual([
      'NL_VAT_1',
      'NL_VAT_1a',
      'NL_VAT_1b',
      'NL_VAT_1c',
      'NL_VAT_1d',
      'NL_VAT_1e',
      'NL_VAT_2',
      'NL_VAT_2a',
      'NL_VAT_3',
      'NL_VAT_3a',
      'NL_VAT_3b',
      'NL_VAT_3bg',
      'NL_VAT_3bt',
      'NL_VAT_3bs',
      'NL_VAT_3c',
      'NL_VAT_4',
      'NL_VAT_4a',
      'NL_VAT_4b',
      'NL_VAT_5',
      'NL_VAT_5a',
      'NL_VAT_5b',
      'NL_VAT_5c',
      'NL_VAT_5d',
      'NL_VAT_5e',
      'NL_VAT_5f',
      'NL_VAT_5g',
    ]);
    expect(nlTaxReportLine('NL_VAT_1')?.sequence).toBe(30);
    expect(nlTaxReportLine('NL_VAT_5g')?.sequence).toBe(630);
    expect(nlTaxReportLine('NL_VAT_5g')?.expressions[0]?.order).toBe(0);
  });

  test('reproduces hierarchy_level and foldability computes', () => {
    expect(nlTaxReportLine('NL_VAT_1')?.hierarchyLevel).toBe(0);
    expect(nlTaxReportLine('NL_VAT_1a')?.hierarchyLevel).toBe(3);
    expect(nlTaxReportLine('NL_VAT_3b')?.hierarchyLevel).toBe(3);
    expect(nlTaxReportLine('NL_VAT_3bg')?.hierarchyLevel).toBe(5);
    expect(nlTaxReportLine('NL_VAT_5a')?.hierarchyLevel).toBe(3);
    expect(nlTaxReportLine('NL_VAT_5a')?.foldability).toBe('never_unfolded');
    expect(nlTaxReportLine('NL_VAT_5c')?.foldability).toBe('never_unfolded');
    expect(nlTaxReportLine('NL_VAT_3b')?.foldability).toBe('always_unfolded');
    expect(nlTaxReportLine('NL_VAT_1a')?.foldability).toBe('always_unfolded');
  });

  test('flattens with parent codes and depth', () => {
    const flat = flattenNlTaxReportLines();
    const line1a = flat.find((entry) => entry.line.code === 'NL_VAT_1a');
    expect(line1a?.line.code).toBe('NL_VAT_1a');
    expect(line1a?.parentCode).toBe('NL_VAT_1');
    expect(line1a?.depth).toBe(1);
    expect(flat.find((entry) => entry.line.code === 'NL_VAT_3bg')?.parentCode).toBe('NL_VAT_3b');
    expect(flat.find((entry) => entry.line.code === 'NL_VAT_3bg')?.depth).toBe(2);
  });

  test('parses tax tag formulas into normalized names and signs', () => {
    expect(parseNlTaxTagFormula('-1a (omzet)')).toEqual({ tagName: '1a (omzet)', negate: true });
    expect(parseNlTaxTagFormula('1e (BTW)')).toEqual({ tagName: '1e (BTW)', negate: false });
    expect(parseNlTaxTagFormula(' -5b (BTW) ')).toEqual({ tagName: '5b (BTW)', negate: true });
    expect(normalizeNlTaxTagName('  a   b ')).toBe('a b');
  });

  test('lists every tax tag expression with its line', () => {
    const expressions = nlTaxTagExpressions();
    expect(expressions).toHaveLength(NL_REPORT_COUNTS.taxTagExpressions);
    expect(expressions.find((entry) => entry.formula === '-1a (omzet)')).toMatchObject({
      lineCode: 'NL_VAT_1a',
      expressionLabel: 'base',
      tagName: '1a (omzet)',
      negate: true,
    });
    expect(expressions.find((entry) => entry.formula === '5b (BTW)')?.lineCode).toBe('NL_VAT_5b');
  });

  test('every tax CSV tag name is created by the report', () => {
    const reportTags = new Set(nlTaxTagExpressions().map((entry) => entry.tagName));
    const chartTags = new Set(
      NL_TAXES.flatMap((tax) =>
        tax.repartitionLines.flatMap((line) => line.tagNames.map(normalizeNlTaxTagName)),
      ),
    );
    for (const tag of chartTags) expect(reportTags.has(tag)).toBe(true);
  });

  test('parses aggregation formulas into signed terms', () => {
    expect(parseNlAggregationFormula('NL_VAT_5a.tax - NL_VAT_5b.tax', 'NL_VAT_5c')).toEqual([
      { lineCode: 'NL_VAT_5c', sourceLineCode: 'NL_VAT_5a', columnLabel: 'tax', sign: 1 },
      { lineCode: 'NL_VAT_5c', sourceLineCode: 'NL_VAT_5b', columnLabel: 'tax', sign: -1 },
    ]);
    const terms = nlAggregationTerms();
    expect(terms).toHaveLength(31);
    expect(terms.every((term) => term.lineCode !== null)).toBe(true);
    expect(
      terms.find((term) => term.lineCode === 'NL_VAT_1' && term.columnLabel === 'tax'),
    ).toEqual({
      lineCode: 'NL_VAT_1',
      sourceLineCode: 'NL_VAT_1a',
      columnLabel: 'tax',
      sign: 1,
    });
    expect(() => parseNlAggregationFormula('not-a-ref')).toThrow('unsupported aggregation term');
  });
});
