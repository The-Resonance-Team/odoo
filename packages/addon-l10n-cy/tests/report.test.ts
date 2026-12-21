import { describe, expect, test } from 'bun:test';

import {
  CY_REPORT_COUNTS,
  CY_TAG_NAMES,
  CY_TAX_REPORT,
  type CyReportExpression,
} from '@odoo/addon-l10n-cy';

const expressions: readonly CyReportExpression[] = CY_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(CY_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): CyReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly CyReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('CY VAT tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 13 lines, 15 expressions', () => {
    expect(CY_TAX_REPORT.columns).toHaveLength(1);
    expect(CY_TAX_REPORT.lines).toHaveLength(13);
    expect(expressions).toHaveLength(15);
    expect(byEngine('tax_tags')).toHaveLength(11);
    expect(byEngine('aggregation')).toHaveLength(3);
    expect(byEngine('external')).toHaveLength(1);
    expect(byEngine('text')).toHaveLength(0);
    expect(CY_REPORT_COUNTS).toEqual({
      columns: 1,
      lines: 13,
      expressions: 15,
      taxTagsExpressions: 11,
      aggregationExpressions: 3,
      externalExpressions: 1,
      textExpressions: 0,
      distinctTaxTagReferences: 11,
    });
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CY_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(13);
    expect(new Set(CY_TAX_REPORT.lines.map((line) => line.code)).size).toBe(13);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(15);
    for (const line of CY_TAX_REPORT.lines) {
      expect(line.expressions.length).toBeGreaterThan(0);
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    const line6 = CY_TAX_REPORT.lines.find((line) => line.code === 'cy_6');
    expect(line6?.expressions.map((expression) => expression.label)).toEqual([
      'balance',
      'sale',
      'purchase',
    ]);
  });

  test('the flat line tree carries the auto_sequence order', () => {
    for (const line of CY_TAX_REPORT.lines) {
      expect(line.parentXmlid).toBeNull();
      expect(line.hierarchyLevel).toBe(0);
    }
    expect(CY_TAX_REPORT.sequence).toBe(10);
    expect(CY_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(CY_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      CY_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
    expect(CY_TAX_REPORT.lines.map((line) => line.code)).toEqual([
      'cy_1',
      'cy_2',
      'cy_3',
      'cy_4',
      'cy_5',
      'cy_6',
      'cy_7',
      'cy_8A',
      'cy_8B',
      'cy_9',
      'cy_10',
      'cy_11A',
      'cy_11B',
    ]);
  });

  test('foldability follows _compute_foldability for this report', () => {
    for (const line of CY_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      expect(line.foldability).toBe(aggregates ? 'never_unfolded' : 'always_unfolded');
    }
    expect(
      CY_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual(['cy_3', 'cy_5', 'cy_6', 'cy_10']);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_line_1_amount').formula).toBe('-1');
    expect(expr('tax_report_line_3_amount').formula).toBe('cy_1.balance + cy_2.balance');
    expect(expr('tax_report_line_5_amount').formula).toBe('cy_3.balance - cy_4.balance');
    expect(expr('tax_report_line_6_amount').formula).toBe(
      'cy_6.sale + cy_6.purchase + cy_10.balance',
    );
    expect(expr('tax_report_line_6_sub_amount').formula).toBe('-6');
    expect(expr('tax_report_line_6rc_sub_amount').formula).toBe('6rc');
    expect(expr('tax_report_line_8A_amount').formula).toBe('-8A');
    expect(expr('tax_report_line_10_amount').formula).toBe('sum');
    expect(expr('tax_report_line_11B_amount').formula).toBe('11B');
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect([...tags].sort()).toEqual([...CY_TAG_NAMES].sort());
  });

  test('aggregation references resolve to report line codes, deduplicated', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('tax_report_line_3_amount').references.lineCodes).toEqual(['cy_1', 'cy_2']);
    expect(expr('tax_report_line_5_amount').references.lineCodes).toEqual(['cy_3', 'cy_4']);
    expect(expr('tax_report_line_6_amount').references.lineCodes).toEqual(['cy_6', 'cy_10']);
    expect(expr('tax_report_line_10_amount').references).toEqual({
      tags: [],
      lineCodes: [],
      accountCodes: [],
    });
  });

  test('expression defaults and the one explicit flag are kept', () => {
    for (const expression of expressions) {
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.carryoverTarget).toBeNull();
    }
    // Only the editable external box 10 carries a subformula.
    expect(
      expressions.filter((expression) => expression.subformula !== null).map((e) => e.xmlid),
    ).toEqual(['tax_report_line_10_amount']);
    expect(expr('tax_report_line_10_amount').subformula).toBe('editable');
    expect(
      expressions.filter((expression) => !expression.greenOnPositive).map((e) => e.xmlid),
    ).toEqual(['tax_report_line_5_amount']);
  });

  test('the header and column keep the XML configuration', () => {
    expect(CY_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.cy',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(CY_TAX_REPORT.name).toEqual({
      en_US: 'Tax Report',
      el_GR: 'Φορολογική Έκθεση',
      tr_TR: 'Vergi Raporu',
    });
    expect(CY_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'tax_report_balance',
      sequence: 20,
      name: { en_US: 'Balance', el_GR: 'Ισορροπία', tr_TR: 'Denge' },
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
  });
});
