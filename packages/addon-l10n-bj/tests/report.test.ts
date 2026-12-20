import { describe, expect, test } from 'bun:test';

import { BJ_TAG_NAMES, BJ_TAX_REPORT, type BjReportExpression } from '@odoo/addon-l10n-bj';

const expressions: readonly BjReportExpression[] = BJ_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(BJ_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): BjReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly BjReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('BJ VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 19 lines, 18 expressions', () => {
    expect(BJ_TAX_REPORT.columns).toHaveLength(1);
    expect(BJ_TAX_REPORT.lines).toHaveLength(19);
    expect(expressions).toHaveLength(18);
    expect(byEngine('tax_tags')).toHaveLength(8);
    expect(byEngine('aggregation')).toHaveLength(7);
    expect(byEngine('external')).toHaveLength(3);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(BJ_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(19);
    expect(new Set(BJ_TAX_REPORT.lines.map((line) => line.code)).size).toBe(19);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(18);
    for (const line of BJ_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      BJ_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual(['BJ_TURNOVER', 'BJ_DEDUCTIONS', 'BJ_NET']);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(BJ_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of BJ_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      BJ_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual(['BJ_TURNOVER', 'BJ_DEDUCTIONS', 'BJ_NET']);
    expect(BJ_TAX_REPORT.sequence).toBe(10);
    expect(BJ_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(BJ_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      BJ_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      BJ_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of BJ_TAX_REPORT.lines) {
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
      BJ_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(8);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_bj_sales_exempt_balance').formula).toBe('-BJ_1');
    expect(expr('account_tax_report_line_bj_sales_total_turnover_balance').formula).toBe(
      'BJ_EXEMPT.balance + BJ_EXPORT.balance + BJ_EXPORT_NON_TAXABLE.balance + BJ_TAXABLE.balance + BJ_SELF.balance',
    );
    expect(expr('account_tax_report_line_bj_deductible_reported_balance').formula).toBe(
      'BJ_REPORTED._applied_carryover_balance',
    );
    expect(expr('account_tax_report_line_bj_deductible_reported_balance_carryover').formula).toBe(
      'most_recent',
    );
    expect(expr('account_tax_report_line_bj_net_to_pay_balance').formula).toBe(
      'BJ_GROSS.balance - BJ_VAT_DEDUCTIBLE.balance',
    );
    expect(expr('account_tax_report_line_bj_credit_to_report_carryover').formula).toBe(
      'BJ_TO_REPORT.balance',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_line_bj_deductible_reported_balance_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(4);
    expect(expr('account_tax_report_line_bj_net_to_pay_balance').subformula).toBe(
      'if_above(XOF(0))',
    );
    expect(expr('account_tax_report_line_bj_credit_to_report_balance').subformula).toBe(
      'if_above(XOF(0))',
    );
    expect(expr('account_tax_report_line_bj_deductible_additional_balance').subformula).toBe(
      'editable',
    );
    expect(expr('account_tax_report_line_bj_credit_to_report_carryover').carryoverTarget).toBe(
      'BJ_REPORTED._applied_carryover_balance',
    );
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(1);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(8);
    // Every tag the taxes post to is read by a report line, and vice versa.
    expect([...tags].sort()).toEqual([...BJ_TAG_NAMES].sort());
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(
      expr('account_tax_report_line_bj_sales_total_turnover_balance').references.lineCodes,
    ).toEqual(['BJ_EXEMPT', 'BJ_EXPORT', 'BJ_EXPORT_NON_TAXABLE', 'BJ_TAXABLE', 'BJ_SELF']);
    expect(expr('account_tax_report_line_bj_net_to_pay_balance').references.lineCodes).toEqual([
      'BJ_GROSS',
      'BJ_VAT_DEDUCTIBLE',
    ]);
    expect(
      expr('account_tax_report_line_bj_credit_to_report_balance').references.lineCodes,
    ).toEqual(['BJ_VAT_DEDUCTIBLE', 'BJ_GROSS']);
  });

  test('external formulas are literals without references', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references.tags).toEqual([]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(byEngine('external').map((expression) => expression.formula)).toEqual([
      'most_recent',
      'sum',
      'sum',
    ]);
    expect(byEngine('account_codes')).toHaveLength(0);
  });

  test('the header keeps the XML configuration', () => {
    expect(BJ_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_bj',
      name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
      countryRef: 'base.bj',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(BJ_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'account_tax_report_bj_balance',
      sequence: 20,
      name: { en_US: 'Balance', fr_FR: 'Solde' },
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
    expect(BJ_TAX_REPORT.lines.every((line) => line.hierarchyLevel === 0)).toBe(true);
  });
});
