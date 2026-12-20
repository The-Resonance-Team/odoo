import { describe, expect, test } from 'bun:test';

import { DZ_TAG_NAMES, DZ_TAX_REPORT, type DzReportExpression } from '@odoo/addon-l10n-dz';

const expressions: readonly DzReportExpression[] = DZ_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(DZ_TAX_REPORT.lines.flatMap((line) => (line.code ? [line.code] : [])));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): DzReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly DzReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('DZ tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 4 columns, 39 lines, 98 expressions', () => {
    expect(DZ_TAX_REPORT.columns).toHaveLength(4);
    expect(DZ_TAX_REPORT.lines).toHaveLength(39);
    expect(expressions).toHaveLength(98);
    expect(byEngine('tax_tags')).toHaveLength(62);
    expect(byEngine('aggregation')).toHaveLength(30);
    expect(byEngine('external')).toHaveLength(6);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(DZ_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(39);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(98);
    expect(
      DZ_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.xmlid),
    ).toEqual([
      'l10n_dz_tax_report_1',
      'l10n_dz_tax_report_1_1_1',
      'l10n_dz_tax_report_1_1_2',
      'l10n_dz_tax_report_1_3',
    ]);
    for (const line of DZ_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the line tree is complete and depth-first', () => {
    const position = new Map(DZ_TAX_REPORT.lines.map((line, index) => [line.xmlid, index]));
    expect(DZ_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(1);
    for (const line of DZ_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) {
        expect(position.get(line.parentXmlid)).toBeLessThan(position.get(line.xmlid) ?? -1);
      }
    }
    expect(DZ_TAX_REPORT.lines.filter((line) => line.code === null)).toHaveLength(4);
  });

  test('hierarchy levels follow _compute_hierarchy_level with the explicit XML values', () => {
    const level = (xmlid: string): number | undefined =>
      DZ_TAX_REPORT.lines.find((line) => line.xmlid === xmlid)?.hierarchyLevel;
    expect(level('l10n_dz_tax_report_1')).toBe(0);
    expect(level('l10n_dz_tax_report_1_1')).toBe(1);
    expect(level('l10n_dz_tax_report_1_2')).toBe(1);
    expect(level('l10n_dz_tax_report_1_3')).toBe(1);
    expect(level('l10n_dz_tax_report_1_1_1')).toBe(3);
    expect(level('l10n_dz_tax_report_1_1_1_1')).toBe(5);
    expect(
      DZ_TAX_REPORT.lines.map((line) => line.hierarchyLevel).filter((n) => n === 5),
    ).toHaveLength(23);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      DZ_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    expect(parents.size).toBe(7);
    for (const line of DZ_TAX_REPORT.lines) {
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
      DZ_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(9);
    expect(
      DZ_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(30);
  });

  test('formulas are verbatim, including sign, spacing and newlines', () => {
    expect(expr('l10n_dz_tax_report_vat_to_pay_total_tag').formula).toBe(
      'l10n_dz_tr_vat_to_be_reported.balance - l10n_dz_tr_vat_to_pay_deduction.balance',
    );
    expect(expr('l10n_dz_tax_report_E3B11_balance_tag').formula).toBe('-E3B11_balance');
    const overall = expr('l10n_dz_tax_report_overall_turnover_exempt_turnover_tag').formula;
    expect(overall.startsWith('l10n_dz_E3B11.exempt_turnover +\n')).toBe(true);
    expect(overall).toContain('l10n_dz_E3B37.exempt_turnover');
    expect(overall.split('\n')).toHaveLength(20);
  });

  test('subformulas and date scopes are kept', () => {
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(8);
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(0);
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(0);
    expect(expr('l10n_dz_tax_report_vat_to_pay_total_tag').subformula).toBe('if_above(DZD(0))');
    expect(expr('l10n_dz_tax_report_vat_to_carry_forward_tag').subformula).toBe('if_above(DZD(0))');
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(62);
    const bundleTags = new Set(DZ_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'E3B32_balance',
      'E3B32_exempt_turnover',
      'E3B32_taxable_turnover',
      'E3B33_balance',
      'E3B33_exempt_turnover',
      'E3B33_taxable_turnover',
    ]);
    // Every tag the tax bundle defines is read by the report.
    expect([...bundleTags].filter((tag) => !tags.has(tag))).toEqual([]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    const unique = new Set(expressions.flatMap((expression) => expression.references.lineCodes));
    expect(unique.size).toBe(33);
    expect(expr('l10n_dz_tax_report_vat_to_pay_total_tag').references.lineCodes).toEqual([
      'l10n_dz_tr_vat_to_be_reported',
      'l10n_dz_tr_vat_to_pay_deduction',
    ]);
  });

  test('external formulas are literals with their subformula', () => {
    for (const expression of byEngine('external')) {
      expect(expression.formula).toBe('sum');
      expect(expression.subformula).toBe('editable;rounding=0');
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
  });

  test('the header keeps the XML configuration', () => {
    expect(DZ_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.dz',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(DZ_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', fr_FR: 'Rapport de Taxes' });
    expect(DZ_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'total_turnover',
      'exempt_turnover',
      'taxable_turnover',
      'balance',
    ]);
  });
});
