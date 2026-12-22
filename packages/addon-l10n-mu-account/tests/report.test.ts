import { describe, expect, test } from 'bun:test';

import {
  buildMuReportLines,
  MU_TAG_NAMES,
  MU_TAX_REPORT,
  MuDataError,
  type MuReportExpression,
} from '@odoo/addon-l10n-mu-account';

const expressions: readonly MuReportExpression[] = MU_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(MU_TAX_REPORT.lines.map((line) => line.code).filter((code) => code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): MuReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly MuReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('MU VAT3 report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 3 columns, 37 lines, 44 expressions', () => {
    expect(MU_TAX_REPORT.columns).toHaveLength(3);
    expect(MU_TAX_REPORT.lines).toHaveLength(37);
    expect(expressions).toHaveLength(44);
    expect(byEngine('tax_tags')).toHaveLength(20);
    expect(byEngine('aggregation')).toHaveLength(16);
    expect(byEngine('external')).toHaveLength(8);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(MU_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(37);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(44);
    for (const line of MU_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      MU_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.xmlid),
    ).toEqual([
      'mu_tr_output',
      'mu_tr_T1',
      'mu_tr_input',
      'mu_tr_T6',
      'mu_tr_T8',
      'mu_tr_vat_account',
    ]);
  });

  test('the line tree is complete', () => {
    const lineXmlids = new Set(MU_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of MU_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(MU_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    expect(MU_TAX_REPORT.lines.filter((line) => line.code === null)).toHaveLength(6);
  });

  test('the XML root has no auto_sequence, so every sequence stays 0', () => {
    // odoo/tools/convert.py:628 only assigns sequences when the root <odoo>
    // sets auto_sequence; tax_report-mu.xml does not (l10n_vn's does).
    expect(MU_TAX_REPORT.sequence).toBe(0);
    expect(MU_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([0, 0, 0]);
    expect(MU_TAX_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
    expect(expressions.every((expression) => expression.sequence === 0)).toBe(true);
  });

  test('hierarchy levels are the effective stored values', () => {
    const counts = new Map<number, number>();
    for (const line of MU_TAX_REPORT.lines) {
      counts.set(line.hierarchyLevel, (counts.get(line.hierarchyLevel) ?? 0) + 1);
    }
    expect([...counts.entries()].sort(([a], [b]) => a - b)).toEqual([
      [0, 3],
      [3, 19],
      [5, 15],
    ]);
    const byLineXmlid = new Map(MU_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
    expect(byLineXmlid.get('mu_tr_output')?.hierarchyLevel).toBe(0);
    expect(byLineXmlid.get('mu_tr_T1')?.hierarchyLevel).toBe(3);
    expect(byLineXmlid.get('mu_tr_T1_1')?.hierarchyLevel).toBe(5);
    expect(byLineXmlid.get('mu_tr_T15_3')?.hierarchyLevel).toBe(5);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      MU_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of MU_TAX_REPORT.lines) {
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
      MU_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(21);
    expect(
      MU_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(16);
    expect(MU_TAX_REPORT.lines.filter((line) => line.foldability === 'foldable')).toHaveLength(0);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('mu_tr_T1_1_value').formula).toBe('-T1_1_value');
    expect(expr('mu_tr_T1_3_value').formula).toBe('T1_3_value');
    expect(expr('mu_tr_T5_value').formula).toBe(
      'T1_1.value + T1_2.value + T1_3.value + T1_4.value + T3.value',
    );
    expect(expr('mu_tr_T15_safe_div').formula).toBe(
      '(T1_1.value + T1_2.value) / (T5.value - T3.value) * 100',
    );
    expect(expr('mu_tr_T15_3_vat_safe_div').formula).toBe(
      '(T15.percent / 100) * (T15_1.value + T15_2.value)',
    );
  });

  test('subformulas, date scopes, carryover targets and figure types are kept', () => {
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(12);
    expect(expr('mu_tr_T4_vat').subformula).toBe('editable;rounding=2');
    expect(expr('mu_tr_T15_percent').subformula).toBe('if_other_expr_below(T14.vat, MUR(0))');
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('mu_tr_T12_applied_carryover').dateScope).toBe('previous_return_period');
    expect(
      expressions.filter((expression) => expression.carryoverTarget !== null).map((e) => e.xmlid),
    ).toEqual(['mu_tr_T16_vat_carryover']);
    expect(expr('mu_tr_T16_vat_carryover').carryoverTarget).toBe('T12._applied_carryover_balance');
    expect(
      expressions
        .filter((expression) => expression.figureType === 'percentage')
        .map((e) => e.label),
    ).toEqual(['percent']);
    expect(MU_TAX_REPORT.columns.map((column) => column.figureType)).toEqual([
      'percentage',
      'monetary',
      'monetary',
    ]);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(20);
    const bundleTags = new Set(MU_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'T12_tag',
      'T1_3_value',
      'T2_vat',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(
      expressions.reduce((total, expression) => total + expression.references.lineCodes.length, 0),
    ).toBe(47);
    expect(expr('mu_tr_T5_value').references.lineCodes).toEqual([
      'T1_1',
      'T1_2',
      'T1_3',
      'T1_4',
      'T3',
    ]);
    expect(expr('mu_tr_T15_percent').references.lineCodes).toEqual(['T15', 'T14']);
    expect(expr('mu_tr_T15_3_vat').references.lineCodes).toEqual(['T15_3', 'T14']);
    expect(expr('mu_tr_T16_vat_carryover').references.lineCodes).toEqual(['T16']);
  });

  test('the header keeps the XML configuration and Odoo option filters', () => {
    expect(MU_TAX_REPORT).toMatchObject({
      xmlid: 'mu_tax_report',
      name: 'VAT3 Report',
      countryRef: 'base.mu',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      searchBar: false,
      loadMoreLimit: 500,
      defaultOpeningDateFilter: 'previous_return_period',
      filterDateRange: true,
      filterUnfoldAll: false,
      filterGrowthComparison: true,
      filterPeriodComparison: true,
      filterJournals: false,
      filterPartner: false,
      filterShowDraft: true,
      filterUnreconciled: false,
      filterMultiCompany: 'tax_units',
    });
  });

  test('a source line with an unknown parent fails closed', () => {
    expect(() =>
      buildMuReportLines([
        { xmlid: 'x', code: null, name: 'X', parentXmlid: 'missing', expressions: [] },
      ]),
    ).toThrow(MuDataError);
  });
});
