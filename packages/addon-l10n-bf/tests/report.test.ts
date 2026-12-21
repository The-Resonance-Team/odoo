import { describe, expect, test } from 'bun:test';

import { BF_TAG_NAMES, BF_TAX_REPORT, type BfReportExpression } from '@odoo/addon-l10n-bf';

const expressions: readonly BfReportExpression[] = BF_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(BF_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): BfReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly BfReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('BF VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 40 lines, 33 expressions', () => {
    expect(BF_TAX_REPORT.columns).toHaveLength(1);
    expect(BF_TAX_REPORT.lines).toHaveLength(40);
    expect(expressions).toHaveLength(33);
    expect(byEngine('tax_tags')).toHaveLength(23);
    expect(byEngine('aggregation')).toHaveLength(6);
    expect(byEngine('external')).toHaveLength(4);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(BF_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(40);
    expect(new Set(BF_TAX_REPORT.lines.map((line) => line.code)).size).toBe(40);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(33);
    for (const line of BF_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      BF_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual([
      'BF_TURNOVER',
      'BF_TAXABLE',
      'BF_DAY',
      'BF_CONTRACT',
      'BF_NON_TAXABLE',
      'BF_GROSS',
      'BF_TAXABLE_18',
      'BF_TAXABLE_10',
      'BF_NET',
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(BF_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of BF_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      BF_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual(['BF_TURNOVER', 'BF_GROSS', 'BF_NET', 'BF_NET_TO_PAY', 'BF_CREDIT_TO_REPORT']);
    expect(BF_TAX_REPORT.sequence).toBe(10);
    expect(BF_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(BF_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      BF_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      BF_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of BF_TAX_REPORT.lines) {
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
      BF_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(8);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_bf_taxable_18_base_balance').formula).toBe('-BF_15_base');
    expect(expr('account_tax_report_line_bf_credit_reported_balance').formula).toBe(
      'BF_CREDIT_REPORTED._applied_carryover_balance',
    );
    expect(expr('account_tax_report_line_bf_credit_reported_balance_carryover').formula).toBe(
      'most_recent',
    );
    expect(expr('account_tax_report_line_bf_net_vat_to_pay_balance').formula).toBe(
      'BF_GROSS_TOTAL.balance - (BF_DEDUCTIBLE.balance + BF_CREDIT_REPORTED.balance - BF_CREDIT_ASKED.balance + BF_CANCELLED.balance + BF_OTHER_DEDUCTION.balance + BF_UNPAID_CREDIT.balance)',
    );
    expect(expr('account_tax_report_line_bf_credit_to_report_carryover').formula).toBe(
      'BF_CREDIT_TO_REPORT.balance',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_line_bf_credit_reported_balance_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(4);
    expect(expr('account_tax_report_line_bf_net_vat_to_pay_balance').subformula).toBe(
      'if_above(XOF(0))',
    );
    expect(expr('account_tax_report_line_bf_credit_asked_balance').subformula).toBe('editable');
    expect(expr('account_tax_report_line_bf_credit_to_report_carryover').carryoverTarget).toBe(
      'BF_CREDIT_REPORTED._applied_carryover_balance',
    );
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(1);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(23);
    const bundleTags = new Set(BF_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'BF_03',
      'BF_05',
      'BF_06',
      'BF_07',
      'BF_08',
      'BF_09',
      'BF_10',
      'BF_12',
      'BF_17',
      'BF_18',
      'BF_26',
      'BF_27',
    ]);
    expect(BF_TAG_NAMES.filter((tag) => !tags.has(tag))).toEqual([]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_bf_gross_total_balance').references.lineCodes).toEqual([
      'BF_TAXABLE_18_TAX',
      'BF_TAXABLE_10_TAX',
      'BF_TAX_OMITTED',
      'BF_TAX_DEDUCTED',
    ]);
    expect(expr('account_tax_report_line_bf_net_vat_to_pay_balance').references.lineCodes).toEqual([
      'BF_GROSS_TOTAL',
      'BF_DEDUCTIBLE',
      'BF_CREDIT_REPORTED',
      'BF_CREDIT_ASKED',
      'BF_CANCELLED',
      'BF_OTHER_DEDUCTION',
      'BF_UNPAID_CREDIT',
    ]);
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
      'BF_24',
    ]);
    expect(byEngine('account_codes')).toHaveLength(0);
  });

  test('the header keeps the XML configuration', () => {
    expect(BF_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_bf',
      name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
      countryRef: 'base.bf',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(BF_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'account_tax_report_bf_balance',
      sequence: 20,
      name: { en_US: 'Balance', fr_FR: 'Solde' },
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
    expect(BF_TAX_REPORT.lines.every((line) => line.hierarchyLevel === 0)).toBe(true);
  });
});
