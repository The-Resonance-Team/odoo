import { describe, expect, test } from 'bun:test';

import { MR_TAG_NAMES, MR_TAX_REPORT, type MrReportExpression } from '@odoo/addon-l10n-mr';

const expressions: readonly MrReportExpression[] = MR_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(
  MR_TAX_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): MrReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly MrReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('MR tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 4 columns, 23 lines, 28 expressions', () => {
    expect(MR_TAX_REPORT.columns).toHaveLength(4);
    expect(MR_TAX_REPORT.lines).toHaveLength(23);
    expect(expressions).toHaveLength(28);
    expect(byEngine('tax_tags')).toHaveLength(9);
    expect(byEngine('aggregation')).toHaveLength(12);
    expect(byEngine('external')).toHaveLength(7);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(MR_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(23);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(28);
    for (const line of MR_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      MR_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.xmlid),
    ).toEqual([
      'tax_report_vat_base',
      'tax_report_base_completed_operations',
      'tax_report_vat',
      'tax_report_deductions',
      'tax_report_vat_net',
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(MR_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of MR_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(MR_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(4);
    expect(MR_TAX_REPORT.sequence).toBe(10);
    expect(MR_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30, 40, 50]);
    expect(MR_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      MR_TAX_REPORT.lines.map((_, index) => 60 + index * 10),
    );
    expect(MR_TAX_REPORT.lines.at(-1)?.sequence).toBe(280);
  });

  test('hierarchy levels follow the explicit 0 and the +3/+2 compute', () => {
    const level = new Map(MR_TAX_REPORT.lines.map((line) => [line.xmlid, line.hierarchyLevel]));
    expect(MR_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 0)).toHaveLength(4);
    expect(level.get('tax_report_base_completed_operations')).toBe(3);
    expect(level.get('tax_report_base_sales')).toBe(5);
    expect(level.get('tax_report_base_total_no_vat')).toBe(3);
    expect(level.get('tax_report_vat_net_carry_forward')).toBe(3);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      MR_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of MR_TAX_REPORT.lines) {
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
      MR_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(9);
    expect(
      MR_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(14);
  });

  test('two lines have no code, as in the XML', () => {
    expect(
      MR_TAX_REPORT.lines.filter((line) => line.code === null).map((line) => line.xmlid),
    ).toEqual(['tax_report_base_completed_operations', 'tax_report_base_total_no_vat']);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_base_sales_16').formula).toBe('-S_16 (base)');
    expect(expr('tax_report_base_services_16').formula).toBe('-S_S_16 (base)');
    expect(expr('tax_report_base_exports_0').formula).toBe('-EXP_0');
    expect(expr('tax_report_base_totals_16').formula).toBe(
      'mr_vat_base_sale.tax_16 + mr_vat_base_services.tax_16',
    );
    expect(expr('tax_report_vat_total_gross_18').formula).toBe(
      'mr_vat_gross.tax_18 + mr_vat_gross.tax_16 + mr_vat_deducted.tax_18 + mr_vat_deducted.tax_16',
    );
    expect(expr('tax_report_vat_net_total_expr').formula).toBe(
      'mr_vat_net_gross.tax_18 - mr_vat_net_deductable.tax_18',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('tax_report_deductions_prev_month_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(expr('tax_report_deductions_prev_month_carryover').formula).toBe('most_recent');
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expressions.filter((expression) => expression.subformula === 'editable')).toHaveLength(
      6,
    );
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(0);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect([...tags].sort()).toEqual([...MR_TAG_NAMES].sort());
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('tax_report_vat_net_total_expr').references.lineCodes).toEqual([
      'mr_vat_net_gross',
      'mr_vat_net_deductable',
    ]);
  });

  test('external expressions read literal subformulas, not report data', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
  });

  test('the header keeps the XML configuration', () => {
    expect(MR_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.mr',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(MR_TAX_REPORT.name).toEqual({
      en_US: 'Tax Report',
      fr_FR: 'Déclaration de TVA',
    });
    expect(MR_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'non_taxables',
      'tax_0',
      'tax_16',
      'tax_18',
    ]);
  });
});
