import { describe, expect, test } from 'bun:test';

import { CI_TAG_NAMES, CI_TAX_REPORT, type CiReportExpression } from '@odoo/addon-l10n-ci';

const expressions: readonly CiReportExpression[] = CI_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(CI_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): CiReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly CiReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('CI VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 23 lines, 40 expressions', () => {
    expect(CI_TAX_REPORT.columns).toHaveLength(2);
    expect(CI_TAX_REPORT.lines).toHaveLength(23);
    expect(expressions).toHaveLength(40);
    expect(byEngine('tax_tags')).toHaveLength(16);
    expect(byEngine('aggregation')).toHaveLength(21);
    expect(byEngine('external')).toHaveLength(3);
    expect(byEngine('account_codes')).toHaveLength(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CI_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(23);
    expect(new Set(CI_TAX_REPORT.lines.map((line) => line.code)).size).toBe(23);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(40);
    for (const line of CI_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      CI_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual(['CI_OPE']);
  });

  test('the line tree is complete and keeps the document order', () => {
    const lineXmlids = new Set(CI_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CI_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      CI_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual([
      'CI_OPE',
      'CI_TAXABLE_TURNOVER',
      'CI_ADJUSTMENT',
      'CI_GROSS',
      'CI_VAT_DEDUCT',
      'CI_NET_TO_PAY',
      'CI_REIMBURSEMENT',
      'CI_REPORT',
    ]);
    // The XML root has no auto_sequence, so every sequence is the Integer default 0.
    expect(CI_TAX_REPORT.sequence).toBe(0);
    expect(CI_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([0, 0]);
    expect(CI_TAX_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
    expect(
      expressions.every((expression) => expression.xmlid.startsWith('account_tax_report_line_ci_')),
    ).toBe(true);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const level = (code: string): number => {
      const line = CI_TAX_REPORT.lines.find((candidate) => candidate.code === code);
      if (!line) throw new Error(`missing line ${code}`);
      return line.hierarchyLevel;
    };
    expect(level('CI_OPE')).toBe(1);
    expect(level('CI_OPE_TOTAL')).toBe(4);
    expect(level('CI_TAXABLE')).toBe(6);
    expect(level('CI_TAXABLE_18')).toBe(8);
    expect(new Set(CI_TAX_REPORT.lines.map((line) => line.hierarchyLevel))).toEqual(
      new Set([1, 4, 6, 8]),
    );
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      CI_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of CI_TAX_REPORT.lines) {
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
      CI_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(10);
    expect(
      CI_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(13);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_ci_operations_total_base').formula).toBe(
      'CI_Export.base + CI_EXEMPT_LEGAL.base + CI_EXEMPT_CONV.base + CI_NON_TAXED.base + CI_TAXABLE.base',
    );
    expect(expr('account_tax_report_line_ci_exportation_base').formula).toBe('-export');
    expect(expr('account_tax_report_line_ci_taxable_18_base_purchase').formula).toBe(
      'base_sale_18rc',
    );
    expect(expr('account_tax_report_line_ci_net_to_pay_tax').formula).toBe(
      'CI_GROSS.tax - CI_VAT_DEDUCT.tax',
    );
    expect(expr('account_tax_report_line_ci_to_report_tax').formula).toBe(
      'CI_VAT_DEDUCT.tax - CI_GROSS.tax - CI_REIMBURSEMENT.tax',
    );
    expect(expr('account_tax_report_line_ci_tva_credit_tax').formula).toBe(
      'CI_CREDIT_REPORTED._applied_carryover_tax',
    );
    expect(expr('account_tax_report_line_ci_to_report_carryover').formula).toBe('CI_REPORT.tax');
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('account_tax_report_line_ci_tva_credit_tax_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(4);
    expect(expr('account_tax_report_line_ci_net_to_pay_tax').subformula).toBe('if_above(XOF(0))');
    expect(expr('account_tax_report_line_ci_to_report_tax').subformula).toBe('if_above(XOF(0))');
    expect(expr('account_tax_report_line_ci_adjustment_tax').subformula).toBe('editable');
    expect(expr('account_tax_report_line_ci_asked_reimbursement_tax').subformula).toBe('editable');
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(1);
    expect(expr('account_tax_report_line_ci_to_report_carryover').carryoverTarget).toBe(
      'CI_CREDIT_REPORTED._applied_carryover_tax',
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(16);
    // Every tag the taxes post to is read by a report line, and vice versa.
    expect([...tags].sort()).toEqual([...CI_TAG_NAMES].sort());
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_ci_operations_total_base').references.lineCodes).toEqual([
      'CI_Export',
      'CI_EXEMPT_LEGAL',
      'CI_EXEMPT_CONV',
      'CI_NON_TAXED',
      'CI_TAXABLE',
    ]);
    expect(expr('account_tax_report_line_ci_net_to_pay_tax').references.lineCodes).toEqual([
      'CI_GROSS',
      'CI_VAT_DEDUCT',
    ]);
    const referenced = new Set(
      expressions.flatMap((expression) => expression.references.lineCodes),
    );
    expect(referenced.size).toBe(20);
  });

  test('external formulas are literals without references', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references.tags).toEqual([]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(byEngine('external').map((expression) => expression.formula)).toEqual([
      'sum',
      'most_recent',
      'sum',
    ]);
  });

  test('the header keeps the XML configuration', () => {
    expect(CI_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_ci',
      name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
      countryRef: 'base.ci',
      rootReportRef: 'account.generic_tax_report',
      sequence: 0,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(CI_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_ci_base',
        sequence: 0,
        name: { en_US: 'Base', fr_FR: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'account_tax_report_ci_tax',
        sequence: 0,
        name: { en_US: 'Tax', fr_FR: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });
});
