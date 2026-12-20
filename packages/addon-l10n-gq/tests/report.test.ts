import { describe, expect, test } from 'bun:test';

import {
  GQ_BUNDLE,
  GQ_SYSCEBNL_BUNDLE,
  GQ_TAX_REPORT,
  type GqReportExpression,
} from '@odoo/addon-l10n-gq';

const expressions: readonly GqReportExpression[] = GQ_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(GQ_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): GqReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly GqReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('GQ VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 13 lines, 20 expressions', () => {
    expect(GQ_TAX_REPORT.columns).toHaveLength(2);
    expect(GQ_TAX_REPORT.lines).toHaveLength(13);
    expect(expressions).toHaveLength(20);
    expect(byEngine('tax_tags')).toHaveLength(13);
    expect(byEngine('aggregation')).toHaveLength(7);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(GQ_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(13);
    expect(new Set(GQ_TAX_REPORT.lines.map((line) => line.code)).size).toBe(13);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(20);
    for (const line of GQ_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(GQ_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of GQ_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(GQ_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    expect(GQ_TAX_REPORT.sequence).toBe(10);
    expect(GQ_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(GQ_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      GQ_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
  });

  test('hierarchy levels: XML 0 on top lines, computed 3 on children', () => {
    for (const line of GQ_TAX_REPORT.lines) {
      expect(line.hierarchyLevel).toBe(line.parentXmlid === null ? 0 : 3);
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      GQ_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of GQ_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      const expected = parents.has(line.xmlid)
        ? 'always_unfolded'
        : aggregates
          ? 'never_unfolded'
          : 'always_unfolded';
      expect(line.foldability).toBe(expected);
    }
    expect(
      GQ_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual(['GQ_VAT_CREDIT', 'GQ_VAT_TO_PAY']);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_gq_sales_base').formula).toBe(
      'GQ_TAXABLE_15.base + GQ_TAXABLE_30.base + GQ_TAXABLE_6.base + GQ_EXPORT.base + GQ_SALE_EXEMPT.base',
    );
    expect(expr('account_tax_report_line_gq_sales_15_base').formula).toBe('-base_15');
    expect(expr('account_tax_report_line_gq_credit_tax').formula).toBe(
      'GQ_VAT_DEDUCT.tax - GQ_SALES.tax',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(2);
    expect(expr('account_tax_report_line_gq_credit_tax').subformula).toBe('if_above(EUR(0))');
    expect(expr('account_tax_report_line_gq_to_pay_tax').subformula).toBe('if_above(EUR(0))');
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
  });

  test('tax_tags references name tags the tax bundles provide', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(13);
    const gqTags = new Set(GQ_BUNDLE.tagNames);
    const syscebnlTags = new Set(GQ_SYSCEBNL_BUNDLE.tagNames);
    // import_tax is read by GQ_IMPORT.tax but the import tax's tax repartition
    // line carries no tag in the CSV, so no tax creates it.
    expect([...tags].filter((tag) => !gqTags.has(tag))).toEqual(['import_tax']);
    expect([...tags].filter((tag) => !syscebnlTags.has(tag))).toEqual(['import_tax']);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_gq_sales_base').references.lineCodes).toEqual([
      'GQ_TAXABLE_15',
      'GQ_TAXABLE_30',
      'GQ_TAXABLE_6',
      'GQ_EXPORT',
      'GQ_SALE_EXEMPT',
    ]);
    expect(expr('account_tax_report_line_gq_net_tag').references.lineCodes).toEqual([
      'GQ_VAT_CREDIT',
      'GQ_VAT_TO_PAY',
    ]);
  });

  test('the header keeps the XML configuration', () => {
    expect(GQ_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_gq',
      countryRef: 'base.gq',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(GQ_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', es_ES: 'Informe Fiscal' });
    expect(GQ_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual(['base', 'tax']);
  });
});
