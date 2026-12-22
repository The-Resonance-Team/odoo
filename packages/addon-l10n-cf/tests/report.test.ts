import { describe, expect, test } from 'bun:test';

import {
  CF_TAX_REPORT,
  cfChartBundle,
  cfReportAggregationTargets,
  cfReportExpressions,
  cfReportTagNames,
  cfReportUnresolvedLineCodes,
  type CfReportExpression,
} from '@odoo/addon-l10n-cf';

const expressions = cfReportExpressions();
const byXmlid = (xmlid: string): CfReportExpression => {
  const found = expressions.find((expression) => expression.xmlid === xmlid);
  if (!found) throw new Error('missing expression ' + xmlid);
  return found;
};
const count = (predicate: (expression: CfReportExpression) => boolean): number =>
  expressions.filter(predicate).length;

describe('CF VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts', () => {
    expect(CF_TAX_REPORT.columns).toHaveLength(2);
    expect(CF_TAX_REPORT.lines).toHaveLength(13);
    expect(expressions).toHaveLength(20);
    expect(count((e) => e.engine === 'tax_tags')).toBe(11);
    expect(count((e) => e.engine === 'aggregation')).toBe(9);
    expect(count((e) => e.engine === 'external')).toBe(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CF_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(13);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(20);
    for (const line of CF_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the report header keeps the XML configuration', () => {
    expect(CF_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_cf',
      name: { en_US: 'VAT Report', fr: 'Déclaration TVA' },
      countryRef: 'base.cf',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
  });

  test('columns keep the auto_sequence order and the monetary default', () => {
    expect(CF_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_cf_balance',
        sequence: 20,
        name: { en_US: 'Base', fr: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'account_tax_report_cf_tax',
        sequence: 30,
        name: { en_US: 'Tax', fr: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('lines keep the auto_sequence order in depth-first document order', () => {
    expect(CF_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 13 }, (_, index) => 40 + index * 10),
    );
  });

  test('the line tree is complete and flat in depth-first order', () => {
    const xmlids = new Set(CF_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CF_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      CF_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual(['CF_SALES', 'CF_VAT_DEDUCT', 'CF_NET']);
    expect(CF_TAX_REPORT.lines.filter((line) => line.parentXmlid !== null)).toHaveLength(10);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const levels = Object.fromEntries(
      [...new Set(CF_TAX_REPORT.lines.map((line) => line.hierarchyLevel))].map((level) => [
        level,
        CF_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === level).length,
      ]),
    );
    // The three top lines set 0 explicitly; a child of a level-0 line adds 3,
    // a child of a level-3 line adds 2.
    expect(levels).toEqual({ 0: 3, 3: 8, 5: 2 });
  });

  test('foldability follows _compute_foldability', () => {
    const foldability = Object.fromEntries(
      ['always_unfolded', 'never_unfolded', 'foldable'].map((value) => [
        value,
        CF_TAX_REPORT.lines.filter((line) => line.foldability === value).length,
      ]),
    );
    expect(foldability).toEqual({ always_unfolded: 11, never_unfolded: 2, foldable: 0 });
  });

  test('formulas are verbatim XML text', () => {
    expect(byXmlid('account_tax_report_line_cf_sales_taxable_19_base').formula).toBe(
      '-base_sale_19',
    );
    expect(byXmlid('account_tax_report_line_cf_sales_base_tag').formula).toBe(
      'CF_TAXABLE.base + CF_EXPORT.base + CF_SALE_EXEMPT.base',
    );
    expect(byXmlid('account_tax_report_line_cf_credit_tax').formula).toBe(
      'CF_VAT_DEDUCT.tax - CF_SALES.tax',
    );
    expect(byXmlid('account_tax_report_line_cf_credit_tax').subformula).toBe('if_above(EUR(0))');
    expect(byXmlid('account_tax_report_line_cf_to_pay_tax').subformula).toBe('if_above(EUR(0))');
    expect(byXmlid('account_tax_report_line_cf_sales_base_tag').subformula).toBe(null);
  });

  test('no expression sets a date scope or carryover target', () => {
    for (const expression of expressions) {
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.carryoverTarget).toBe(null);
    }
  });

  test('tax_tags references name the tags', () => {
    const reportTags = cfReportTagNames();
    expect(reportTags).toHaveLength(11);
    for (const expression of expressions) {
      if (expression.engine !== 'tax_tags') continue;
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
  });

  test('the report reads one tag that no tax repartition line produces', () => {
    const bundleTags = new Set(cfChartBundle('cf').tagNames);
    expect(cfReportTagNames().filter((tag) => !bundleTags.has(tag))).toEqual(['import_tax']);
  });

  test('aggregation references resolve to report line codes', () => {
    expect(cfReportUnresolvedLineCodes()).toEqual([]);
    expect(cfReportAggregationTargets()).toEqual([
      'CF_TAXABLE',
      'CF_EXPORT',
      'CF_SALE_EXEMPT',
      'CF_TAXABLE_19',
      'CF_TAXABLE_5',
      'CF_PURC_TAXABLE',
      'CF_IMPORT',
      'CF_PURC_EXEMPT',
      'CF_VAT_CREDIT',
      'CF_VAT_TO_PAY',
      'CF_VAT_DEDUCT',
      'CF_SALES',
    ]);
    expect(byXmlid('account_tax_report_line_cf_credit_tax').references.lineCodes).toEqual([
      'CF_VAT_DEDUCT',
      'CF_SALES',
    ]);
    expect(byXmlid('account_tax_report_line_cf_to_pay_tax').references.lineCodes).toEqual([
      'CF_SALES',
      'CF_VAT_DEDUCT',
    ]);
  });
});
