import { describe, expect, test } from 'bun:test';

import { NE_TAX_REPORT, NE_TAX_TAG_NAMES, type NeReportExpression } from '@odoo/addon-l10n-ne';

const lines = NE_TAX_REPORT.lines;
const expressions: readonly NeReportExpression[] = lines.flatMap((line) => line.expressions);
const lineCodes = new Set(lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): NeReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly NeReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('NE VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 25 lines, 22 expressions', () => {
    expect(NE_TAX_REPORT.columns).toHaveLength(1);
    expect(lines).toHaveLength(25);
    expect(expressions).toHaveLength(22);
    expect(byEngine('tax_tags')).toHaveLength(12);
    expect(byEngine('aggregation')).toHaveLength(7);
    expect(byEngine('external')).toHaveLength(3);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(lines.map((line) => line.xmlid)).size).toBe(25);
    expect(new Set(lines.map((line) => line.code)).size).toBe(25);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(22);
    for (const line of lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(lines.filter((line) => line.expressions.length === 0).map((line) => line.code)).toEqual([
      'NE_TURNOVER',
      'NE_GROSS',
      'NE_DEDUCTIBLE',
      'NE_NET',
      'NE_REGULARISATION',
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(lines.map((line) => line.xmlid));
    for (const line of lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(lines.filter((line) => line.parentXmlid === null)).toHaveLength(4);
    expect(NE_TAX_REPORT.sequence).toBe(10);
    expect(NE_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(lines.map((line) => line.sequence)).toEqual(lines.map((_, index) => 30 + index * 10));
    expect(lines.every((line) => line.hierarchyLevel === 0)).toBe(true);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of lines) {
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
    expect(lines.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(17);
    expect(lines.filter((line) => line.foldability === 'never_unfolded')).toHaveLength(8);
  });

  test('names are verbatim, including the trailing space of NE_GROSS', () => {
    expect(NE_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fr_FR: 'Déclaration TVA' });
    expect(NE_TAX_REPORT.columns[0]?.name).toEqual({ en_US: 'Balance', fr_FR: 'Solde' });
    expect(lines.find((line) => line.code === 'NE_GROSS')?.name.en_US).toBe('II. Gross VAT ');
    // The XML leaves it untranslated; fr.po:61-63 supplies the French name.
    expect(lines.find((line) => line.code === 'NE_REGULARISATION')?.name).toEqual({
      en_US: 'Regularisation',
      fr_FR: 'Régularisations',
    });
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_ne_sales_goods_balance').formula).toBe('-NE_1');
    expect(expr('account_tax_report_line_ne_sales_self_balance').formula).toBe('NE_3');
    expect(expr('account_tax_report_line_ne_sales_imposable_balance').formula).toBe(
      'NE_GOODS.balance + NE_SERVICE.balance + NE_SELF.balance',
    );
    expect(expr('account_tax_report_line_ne_net_to_pay_balance').formula).toBe(
      'NE_GROSS_VAT.balance + NE_REPAY.balance - NE_DEDUCTIBLE_TOTAL.balance - NE_DEDUCTIBLE_ADDITION.balance',
    );
    expect(expr('account_tax_report_line_ne_credit_to_report_balance').formula).toBe(
      'NE_DEDUCTIBLE_TOTAL.balance + NE_DEDUCTIBLE_ADDITION.balance - NE_GROSS_VAT.balance - NE_REPAY.balance',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_line_ne_deductible_reported_balance_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('account_tax_report_line_ne_net_to_pay_balance').subformula).toBe(
      'if_above(XOF(0))',
    );
    expect(expr('account_tax_report_line_ne_net_repay_balance').subformula).toBe('editable');
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(4);
    expect(expr('account_tax_report_line_ne_credit_to_report_balance').carryoverTarget).toBeNull();
    expect(expr('account_tax_report_line_ne_credit_to_report_carryover').carryoverTarget).toBe(
      'NE_REPORTED._applied_carryover_balance',
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(12);
    const known = new Set(NE_TAX_TAG_NAMES);
    expect([...tags].filter((tag) => !known.has(tag))).toEqual(['NE_14']);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(
      expr('account_tax_report_line_ne_deductible_reported_balance').references.lineCodes,
    ).toEqual(['NE_REPORTED']);
    expect(expr('account_tax_report_line_ne_net_to_pay_balance').references.lineCodes).toEqual([
      'NE_GROSS_VAT',
      'NE_REPAY',
      'NE_DEDUCTIBLE_TOTAL',
      'NE_DEDUCTIBLE_ADDITION',
    ]);
  });

  test('no formula reads account codes in this report', () => {
    expect(byEngine('account_codes')).toHaveLength(0);
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('the header keeps the XML configuration', () => {
    expect(NE_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_ne',
      countryCode: 'NE',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
  });
});
