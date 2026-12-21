import { describe, expect, test } from 'bun:test';

import { AE_TAG_NAMES, AE_TAX_REPORT, type AeReportExpression } from '@odoo/addon-l10n-ae';

const expressions: readonly AeReportExpression[] = AE_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(
  AE_TAX_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): AeReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly AeReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('AE VAT201 report structure (l10n_ae, pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 3 columns, 24 lines, 45 expressions', () => {
    expect(AE_TAX_REPORT.columns).toHaveLength(3);
    expect(AE_TAX_REPORT.lines).toHaveLength(24);
    expect(expressions).toHaveLength(45);
    expect(byEngine('tax_tags')).toHaveLength(26);
    expect(byEngine('aggregation')).toHaveLength(10);
    expect(byEngine('external')).toHaveLength(9);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(AE_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(24);
    expect(new Set(lineCodes).size).toBe(20);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(45);
    for (const line of AE_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      AE_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.xmlid),
    ).toEqual([
      'tax_report_line_all_sales',
      'tax_report_line_standard_rated_supplies',
      'tax_report_line_all_expense',
      'tax_report_line_net_vat_due',
    ]);
  });

  test('codes are the 20 VAT201 boxes in document order', () => {
    expect(AE_TAX_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code]))).toEqual([
      'uae_1',
      'uae_1a',
      'uae_1b',
      'uae_1c',
      'uae_1d',
      'uae_1e',
      'uae_1f',
      'uae_1g',
      'uae_2',
      'uae_3',
      'uae_4',
      'uae_5',
      'uae_6',
      'uae_7',
      'uae_8',
      'uae_9',
      'uae_10',
      'uae_11',
      'uae_12',
      'uae_13',
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(AE_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of AE_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(AE_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    expect(AE_TAX_REPORT.sequence).toBe(10);
    expect(AE_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30, 40]);
    expect(AE_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      AE_TAX_REPORT.lines.map((_, index) => 50 + index * 10),
    );
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    expect(AE_TAX_REPORT.lines.map((line) => [line.code, line.hierarchyLevel]).slice(0, 4)).toEqual(
      [
        [null, 0],
        ['uae_1', 3],
        ['uae_1a', 5],
        ['uae_1b', 5],
      ],
    );
    expect(AE_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 0)).toHaveLength(3);
    expect(AE_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 5)).toHaveLength(7);
    expect(AE_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 3)).toHaveLength(14);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      AE_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of AE_TAX_REPORT.lines) {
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
    const foldability = (code: string): string | undefined =>
      AE_TAX_REPORT.lines.find((line) => line.code === code)?.foldability;
    expect(foldability('uae_1')).toBe('always_unfolded');
    expect(foldability('uae_1a')).toBe('never_unfolded');
    expect(foldability('uae_4')).toBe('always_unfolded');
    expect(foldability('uae_8')).toBe('never_unfolded');
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_line_standard_rated_supplies_abu_dhabi_tax').formula).toBe('-1(a)T');
    expect(expr('tax_report_line_adjustment_import_uae_tax').formula).toBe('uae_7.base*0.05');
    expect(expr('tax_report_line_net_vat_due_period_tax').formula).toBe('uae_12.tax-uae_13.tax');
    expect(expr('tax_report_line_all_sales_total_base').formula).toContain('uae_7.base');
    expect(expr('tax_report_line_standard_rated_expense_adj').subformula).toBe(
      'editable;rounding=2',
    );
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(9);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(26);
    for (const tag of tags) expect(AE_TAG_NAMES).toContain(tag);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('tax_report_line_adjustment_import_uae_tax').references.lineCodes).toEqual([
      'uae_7',
    ]);
    expect(expr('tax_report_line_total_value_due_tax_period_tax').references.lineCodes).toEqual([
      'uae_8',
    ]);
    expect(expr('tax_report_line_net_vat_due_period_tax').references.lineCodes).toEqual([
      'uae_12',
      'uae_13',
    ]);
    expect(expr('tax_report_line_all_sales_total_tax').references.lineCodes).toEqual([
      'uae_1a',
      'uae_1b',
      'uae_1c',
      'uae_1d',
      'uae_1e',
      'uae_1f',
      'uae_1g',
      'uae_2',
      'uae_3',
      'uae_6',
      'uae_7',
    ]);
  });

  test('external formulas read no line or tag', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references).toEqual({ tags: [], lineCodes: [] });
    }
  });

  test('the header keeps the XML configuration', () => {
    expect(AE_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: 'VAT201 Form',
      countryRef: 'base.ae',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(AE_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'base',
      'tax',
      'adj',
    ]);
  });
});
