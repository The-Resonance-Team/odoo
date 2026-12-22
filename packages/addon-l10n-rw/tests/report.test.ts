import { describe, expect, test } from 'bun:test';

import {
  RW_REPORT_COUNTS,
  RW_TAG_NAMES,
  RW_TAX_REPORT,
  type RwReportExpression,
} from '@odoo/addon-l10n-rw';

const expressions: readonly RwReportExpression[] = RW_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const byEngine = (engine: string): readonly RwReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);
const expr = (xmlid: string): RwReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};

describe('RW tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 report, 2 columns, 19 lines, 21 expressions', () => {
    expect(RW_REPORT_COUNTS).toEqual({ reports: 1, columns: 2, lines: 19, expressions: 21 });
    expect(RW_TAX_REPORT.columns).toHaveLength(2);
    expect(RW_TAX_REPORT.lines).toHaveLength(19);
    expect(expressions).toHaveLength(21);
    expect(byEngine('tax_tags')).toHaveLength(10);
    expect(byEngine('aggregation')).toHaveLength(9);
    expect(byEngine('external')).toHaveLength(2);
  });

  test('the header keeps the XML configuration', () => {
    expect(RW_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'Tax Report' },
      countryRef: 'base.rw',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
  });

  test('columns keep their labels and the monetary figure type default', () => {
    expect(RW_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_base',
        sequence: 20,
        name: { en_US: 'base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'tax_report_tax',
        sequence: 30,
        name: { en_US: 'tax' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('sequence is the auto_sequence counter: report 10, columns 20-30, lines 40-220', () => {
    expect(RW_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      RW_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
    expect(RW_TAX_REPORT.lines.at(-1)?.sequence).toBe(220);
  });

  test('every line and expression is represented exactly once with unique labels', () => {
    expect(new Set(RW_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(19);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(21);
    for (const line of RW_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
      expect(line.parentXmlid).toBeNull();
    }
    expect(RW_TAX_REPORT.lines.filter((line) => line.expressions.length === 0)).toEqual([]);
    expect(
      RW_TAX_REPORT.lines.find((line) => line.xmlid === 'tax_report_carry_over')?.expressions,
    ).toHaveLength(3);
  });

  test('hierarchy_level: explicit XML 0 on lines 90 and 95, computed 1 elsewhere', () => {
    const zero = RW_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 0);
    expect(zero.map((line) => line.xmlid)).toEqual([
      'tax_report_vat_refund_claim',
      'tax_report_vat_due',
    ]);
    expect(RW_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 1)).toHaveLength(17);
    // Lines 90 and 95 set no code in the XML.
    expect(zero.map((line) => line.code)).toEqual(['', '']);
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(
      RW_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(9);
    expect(
      RW_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(10);
    for (const line of RW_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      expect(line.foldability).toBe(aggregates ? 'never_unfolded' : 'always_unfolded');
    }
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_value_supplies_during_month_expr').formula).toBe('-5.base');
    expect(expr('tax_report_total_not_taxable_expr').formula).toBe(
      'rw_exempted_sales.base + rw_zero_rated_sales.base + rw_export.base ',
    );
    expect(expr('tax_report_vat_refund_expr').formula).toBe(
      'rw_vat_payable.tax - (rw_vat_paid_on_input.tax + rw_vat_reverse_charge_deductible.tax)',
    );
    expect(expr('tax_report_22_balance').formula).toBe(
      'rw_carry_over.tag + rw_carry_over._applied_carryover_balance',
    );
  });

  test('subformulas and date scopes are kept', () => {
    const withSubformula = expressions.filter((expression) => expression.subformula !== null);
    expect(withSubformula.map((expression) => [expression.label, expression.subformula])).toEqual([
      ['tax', 'editable'],
      ['tax', 'if_below(RWF(0))'],
      ['tax', 'if_above(RWF(0))'],
    ]);
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('tax_report_carry_over_applied_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(10);
    const bundleTags = new Set(RW_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag))).toEqual(['75.tax']);
  });

  test('aggregation references resolve to report line codes', () => {
    const lineCodes = new Set(RW_TAX_REPORT.lines.map((line) => line.code));
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('tax_report_vat_refund_expr').references.lineCodes).toEqual([
      'rw_vat_payable',
      'rw_vat_paid_on_input',
      'rw_vat_reverse_charge_deductible',
    ]);
    expect(expr('tax_report_22_balance').references.lineCodes).toEqual(['rw_carry_over']);
  });

  test('no formula reads account codes in this report', () => {
    expect(byEngine('account_codes')).toHaveLength(0);
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });
});
