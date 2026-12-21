import { describe, expect, test } from 'bun:test';

import { KZ_TAX_REPORT, taxTagName, type KzReportExpression } from '@odoo/addon-l10n-kz';

const expressions: readonly KzReportExpression[] = KZ_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(
  KZ_TAX_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): KzReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly KzReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('KZ Form 300.00 report structure (pinned l10n_kz Odoo 20)', () => {
  test('pins the XML counts: 2 columns, 55 lines, 59 expressions', () => {
    expect(KZ_TAX_REPORT.columns).toHaveLength(2);
    expect(KZ_TAX_REPORT.lines).toHaveLength(55);
    expect(expressions).toHaveLength(59);
    expect(byEngine('tax_tags')).toHaveLength(15);
    expect(byEngine('aggregation')).toHaveLength(12);
    expect(byEngine('external')).toHaveLength(32);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(58);
  });

  test('the header keeps the XML configuration and translations', () => {
    expect(KZ_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_kz_tr_form_300_00',
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.kz',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: null,
    });
    expect(KZ_TAX_REPORT.name).toEqual({
      en_US: 'VAT Report - Form 300.00',
      ru: 'Отчет по НДС - Форма 300.00',
    });
    expect(
      KZ_TAX_REPORT.columns.map((column) => [column.expressionLabel, column.figureType]),
    ).toEqual([
      ['net', 'monetary'],
      ['tax', 'monetary'],
    ]);
  });

  test('the source has no auto_sequence, so every sequence stays unset', () => {
    expect(KZ_TAX_REPORT.sequence).toBeNull();
    expect(KZ_TAX_REPORT.columns.every((column) => column.sequence === null)).toBe(true);
    expect(KZ_TAX_REPORT.lines.every((line) => line.sequence === null)).toBe(true);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const titles = KZ_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 0);
    expect(titles.map((line) => line.xmlid)).toEqual([
      'l10n_kz_tr_title_vat_calculation',
      'l10n_kz_tr_title_vat_sum',
      'l10n_kz_tr_title_vat_tax_period',
    ]);
    const byId = new Map(KZ_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
    expect(byId.get('l10n_kz_tr_line_300_00_001')?.hierarchyLevel).toBe(3);
    expect(byId.get('l10n_kz_tr_line_300_00_001_1')?.hierarchyLevel).toBe(5);
    expect(byId.get('l10n_kz_tr_line_300_00_025_1')?.hierarchyLevel).toBe(5);
    expect(Math.max(...KZ_TAX_REPORT.lines.map((line) => line.hierarchyLevel))).toBe(5);
  });

  test('foldability follows _compute_foldability without groupby', () => {
    const parents = new Set(
      KZ_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of KZ_TAX_REPORT.lines) {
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
      KZ_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(22);
    expect(
      KZ_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(33);
  });

  test('only the three title lines have no code', () => {
    expect(KZ_TAX_REPORT.lines.filter((line) => line.code === null)).toHaveLength(3);
    expect(
      new Set(KZ_TAX_REPORT.lines.flatMap((line) => (line.code ? [line.code] : []))).size,
    ).toBe(52);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('l10n_kz_tr_expression_300_00_001_1_net').formula).toBe(
      '-I. With the issuance of invoices net',
    );
    expect(expr('l10n_kz_tr_expression_300_00_008_net').formula).toBe(
      '(L10N_KZ_300_00_002.net / (L10N_KZ_300_00_001.net + L10N_KZ_300_00_002.net + L10N_KZ_300_00_003.net)) * 100',
    );
    expect(expr('l10n_kz_tr_expression_300_00_021_net').formula).toContain(
      'L10N_KZ_300_00_029.net',
    );
  });

  test('subformulas, figure type, date scope and carryover are kept', () => {
    expect(
      expressions.filter((expression) => expression.subformula === 'editable;rounding=2'),
    ).toHaveLength(32);
    expect(
      expressions.filter((expression) => expression.subformula === 'ignore_zero_division'),
    ).toHaveLength(2);
    expect(
      expressions
        .filter((expression) => expression.figureType === 'percentage')
        .map((e) => e.xmlid),
    ).toEqual(['l10n_kz_tr_expression_300_00_007_net']);
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([taxTagName(expression.formula)]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(new Set(expressions.flatMap((expression) => expression.references.tags)).size).toBe(15);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect([...expr('l10n_kz_tr_expression_300_00_001_net').references.lineCodes]).toEqual([
      'L10N_KZ_300_00_001_1',
      'L10N_KZ_300_00_001_2',
    ]);
  });

  test('the XML repeats one expression xmlid on lines 025_1 and 025_2', () => {
    const repeated = expressions.filter(
      (expression) => expression.xmlid === 'l10n_kz_tr_expression_300_00_025_1_tax',
    );
    expect(repeated).toHaveLength(2);
  });
});
