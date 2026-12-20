import { describe, expect, test } from 'bun:test';

import { MA_TAG_NAMES, MA_TAX_REPORT, type MaReportExpression } from '@odoo/addon-l10n-ma';

const expressions: readonly MaReportExpression[] = MA_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(MA_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): MaReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly MaReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('MA VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 4 columns, 115 lines, 198 expressions', () => {
    expect(MA_TAX_REPORT.columns).toHaveLength(4);
    expect(MA_TAX_REPORT.lines).toHaveLength(115);
    expect(expressions).toHaveLength(198);
    expect(byEngine('tax_tags')).toHaveLength(121);
    expect(byEngine('aggregation')).toHaveLength(61);
    expect(byEngine('external')).toHaveLength(16);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(MA_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(115);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(198);
    for (const line of MA_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      MA_TAX_REPORT.lines.filter((line) => line.code === '').map((line) => line.xmlid),
    ).toEqual([
      'tax_report_part_a',
      'tax_report_part_c',
      'tax_report_part_ded',
      'tax_report_part_results',
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(MA_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of MA_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(MA_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(9);
    expect(MA_TAX_REPORT.sequence).toBe(10);
    expect(MA_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30, 40, 50]);
    expect(MA_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      MA_TAX_REPORT.lines.map((_, index) => 60 + index * 10),
    );
    expect(MA_TAX_REPORT.lines.at(-1)?.sequence).toBe(1200);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      MA_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of MA_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      expect(line.foldability).toBe(
        parents.has(line.xmlid) || !aggregates ? 'always_unfolded' : 'never_unfolded',
      );
    }
    expect(
      MA_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(65);
    expect(
      MA_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(50);
  });

  test('the header keeps the XML configuration and the model defaults', () => {
    expect(MA_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report_vat',
      countryRef: 'base.ma',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
      loadMoreLimit: 500,
      searchBar: false,
    });
    expect(MA_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fr: 'Déclaration TVA' });
    expect(MA_TAX_REPORT.columns[2]).toMatchObject({
      expressionLabel: 'pro',
      figureType: 'percentage',
    });
    expect(MA_TAX_REPORT.columns[0]?.figureType).toBe('monetary');
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_line_10_base').formula).toBe(
      'l10n_ma_vat_20.base + l10n_ma_vat_30.base + l10n_ma_vat_40.base + l10n_ma_vat_50.base + l10n_ma_vat_b.base_sum',
    );
    expect(expr('tax_report_line_60_base').formula).toBe(
      'l10n_ma_vat_10.base - l10n_ma_vat_20.base - l10n_ma_vat_30.base - l10n_ma_vat_40.base - l10n_ma_vat_50.base',
    );
    expect(expr('tax_report_line_204_tax').subformula).toBe(
      'if_other_expr_below(l10n_ma_vat_204.tax_criterium, EUR(0))',
    );
    expect(expr('tax_report_line_55_base')).toMatchObject({
      engine: 'external',
      formula: 'most_recent',
      subformula: 'editable;rounding=2',
    });
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(21);
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(2);
    expect(expr('tax_report_line_170_applied_carryover').dateScope).toBe('previous_return_period');
    expect(expr('tax_report_line_170_initial_carryover').dateScope).toBe('previous_return_period');
    expect(
      expressions
        .filter((expression) => expression.carryoverTarget !== null)
        .map((e) => [e.xmlid, e.carryoverTarget]),
    ).toEqual([['tax_report_line_203_carryover', 'l10n_ma_vat_170._applied_carryover_tax']]);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(121);
    const bundleTags = new Set(MA_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual(['170T']);
  });

  test('aggregation references resolve to report line codes', () => {
    expect(
      byEngine('aggregation')
        .filter((expression) => expression.references.lineCodes.length === 0)
        .map((expression) => [expression.xmlid, expression.formula]),
    ).toEqual([['l10n_ma_vat_d_prorata_pro_default', '100']]);
    for (const expression of byEngine('aggregation')) {
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(new Set(expressions.flatMap((expression) => expression.references.lineCodes)).size).toBe(
      105,
    );
    expect(expr('tax_report_line_204_tax').references.lineCodes).toEqual([
      'l10n_ma_vat_121',
      'l10n_ma_vat_122',
      'l10n_ma_vat_123',
      'l10n_ma_vat_124',
      'l10n_ma_vat_129',
      'l10n_ma_vat_204',
    ]);
  });

  test('no formula reads account codes in this report', () => {
    expect(byEngine('account_codes')).toHaveLength(0);
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });
});
