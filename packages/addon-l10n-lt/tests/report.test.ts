import { describe, expect, test } from 'bun:test';

import {
  LT_REPORT_ONLY_TAGS,
  LT_TAG_NAMES,
  LT_TAX_REPORT,
  ltAggregationTerms,
  ltExternalFormula,
  ltReportExpressions,
  ltTaxTagFormula,
  type LtReportExpression,
} from '@odoo/addon-l10n-lt';

const expressions: readonly LtReportExpression[] = ltReportExpressions(LT_TAX_REPORT);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): LtReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly LtReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('LT VAT declaration report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 31 lines, 30 expressions', () => {
    expect(LT_TAX_REPORT.xmlid).toBe('lt_tax_report');
    expect(LT_TAX_REPORT.name).toEqual({
      en_US: 'Value Added Tax Declaration',
      lt_LT: 'Pridėtinės Vertės Mokesčio Deklaracija',
    });
    expect(LT_TAX_REPORT.countryRef).toBe('base.lt');
    expect(LT_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(LT_TAX_REPORT.availabilityCondition).toBe('country');
    expect(LT_TAX_REPORT.allowForeignVat).toBe(true);
    expect(LT_TAX_REPORT.columns).toHaveLength(1);
    expect(LT_TAX_REPORT.lines).toHaveLength(31);
    expect(expressions).toHaveLength(30);
    expect(byEngine('tax_tags')).toHaveLength(25);
    expect(byEngine('aggregation')).toHaveLength(4);
    expect(byEngine('external')).toHaveLength(1);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(LT_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(31);
    expect(new Set(LT_TAX_REPORT.lines.map((line) => line.code)).size).toBe(31);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(30);
    for (const line of LT_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      LT_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual(['lt_vat_1', 'lt_vat_2', 'l10n_lt_vat_3', 'l10n_lt_vat_4', 'l10n_lt_vat_5']);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(LT_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of LT_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(LT_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(6);
    expect(LT_TAX_REPORT.sequence).toBe(10);
    expect(LT_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(LT_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      LT_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    for (const line of LT_TAX_REPORT.lines) {
      expect(line.hierarchyLevel).toBe(line.parentXmlid === null ? 1 : 3);
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      LT_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of LT_TAX_REPORT.lines) {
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
      LT_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual(['lt_vat_18', 'lt_vat_20', 'lt_vat_28', 'lt_vat_35', 'lt_vat_36']);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_line_11_tag').formula).toBe('-11_base');
    expect(expr('tax_report_line_18_balance').formula).toBe(
      'lt_vat_18.tax_tag + lt_vat_18.tax_tag_triangular',
    );
    expect(expr('tax_report_line_20_balance').formula).toBe(
      'lt_vat_20.tax_tag + lt_vat_20.tax_tag_eu',
    );
    expect(expr('tax_report_line_35_tag').formula).toBe(
      'lt_vat_25.balance + lt_vat_26.balance + lt_vat_27.balance',
    );
    expect(expr('tax_report_line_36_tag').formula).toBe(
      'lt_vat_27.balance + lt_vat_29.balance + lt_vat_30.balance + lt_vat_31.balance + lt_vat_32.balance + lt_vat_33.balance + lt_vat_34.balance - lt_vat_35.balance',
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(25);
    const bundleTags = new Set(LT_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual(['26_tax', '27_tax']);
    expect([...LT_REPORT_ONLY_TAGS]).toEqual(['26_tax', '27_tax']);
  });

  test('aggregation references resolve to report line codes and labels', () => {
    const lines = new Map(LT_TAX_REPORT.lines.map((line) => [line.code, line]));
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes).toEqual([
        ...new Set(expression.aggregationTerms.map((term) => term.lineCode)),
      ]);
      for (const term of expression.aggregationTerms) {
        const target = lines.get(term.lineCode);
        expect(target).toBeDefined();
        expect(
          target?.expressions.some((candidate) => candidate.label === term.expressionLabel),
        ).toBe(true);
      }
    }
    expect(expr('tax_report_line_36_tag').aggregationTerms.map((term) => term.lineCode)).toEqual([
      'lt_vat_27',
      'lt_vat_29',
      'lt_vat_30',
      'lt_vat_31',
      'lt_vat_32',
      'lt_vat_33',
      'lt_vat_34',
      'lt_vat_35',
    ]);
  });

  test('the external expression keeps its options', () => {
    const external = expr('tax_report_line_28_tag');
    expect(external.subformula).toBe('editable;rounding=0');
    expect(external.external).toEqual({ editable: true, rounding: 0 });
  });
});

describe('report formula helpers', () => {
  test('ltTaxTagFormula strips every leading minus and records the sign', () => {
    expect(ltTaxTagFormula('-11_base')).toEqual({ name: '11_base', negated: true });
    expect(ltTaxTagFormula('25_tax')).toEqual({ name: '25_tax', negated: false });
    expect(ltTaxTagFormula('--x')).toEqual({ name: 'x', negated: true });
  });

  test('ltAggregationTerms splits on operators, skips coefficients and dedupes', () => {
    expect(ltAggregationTerms('a.b + 2 * c.d - (a.b)')).toEqual([
      { lineCode: 'a', expressionLabel: 'b' },
      { lineCode: 'c', expressionLabel: 'd' },
    ]);
    expect(() => ltAggregationTerms('a.')).toThrow('bad term');
  });

  test('ltExternalFormula reads the semicolon options', () => {
    expect(ltExternalFormula('editable;rounding=0')).toEqual({ editable: true, rounding: 0 });
    expect(ltExternalFormula('rounding=2')).toEqual({ editable: false, rounding: 2 });
    expect(ltExternalFormula(null)).toEqual({ editable: false, rounding: null });
    expect(() => ltExternalFormula('rounding=x')).toThrow('bad rounding');
  });
});
