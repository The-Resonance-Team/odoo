import { describe, expect, test } from 'bun:test';

import { AT_REPORT_COUNTS, AT_TAX_REPORT } from '@odoo/addon-l10n-at';

describe('Austrian U1/U30 tax report structure (l10n_at account_tax_report_data.xml)', () => {
  test('pins the generated counts', () => {
    expect(AT_REPORT_COUNTS).toEqual({
      reports: 1,
      columns: 2,
      lines: 63,
      expressions: 72,
      taxTagsExpressions: 61,
      aggregationExpressions: 11,
      referencedLineCodes: 34,
      taxTagNames: 61,
    });
  });

  test('the report header keeps its Odoo values', () => {
    expect(AT_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'Tax Report', de: 'Steuerbericht' },
      countryRef: 'base.at',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(AT_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Base', de: 'Bemessungsgrundlage' },
        expressionLabel: 'base',
      },
      {
        xmlid: 'tax_report_vat',
        sequence: 30,
        name: { en_US: 'VAT', de: 'Umsatzsteuer' },
        expressionLabel: 'vat',
      },
    ]);
  });

  test('lines are unique and keep the loader sequences, explicit ones included', () => {
    expect(AT_TAX_REPORT.lines).toHaveLength(63);
    expect(new Set(AT_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(63);
    const sequences = AT_TAX_REPORT.lines.map((line) => line.sequence);
    expect(sequences.filter((sequence) => sequence <= 40)).toEqual([5, 10, 20, 30, 40]);
    expect(Math.max(...sequences)).toBe(620);
  });

  test('the line hierarchy and codes are complete', () => {
    const roots = AT_TAX_REPORT.lines.filter((line) => line.parentXmlid === null);
    expect(roots.map((line) => line.xmlid)).toEqual([
      'tax_report_line_l10n_at_non_tva_sale_report_title',
      'tax_report_line_l10n_at_tva_sale_report_title',
      'tax_report_line_l10n_at_tva_purchase_report_title',
      'tax_report_line_l10n_at_tva_final_report_title',
      'tax_report_line_l10n_at_tva_line_7',
    ]);
    const codes = AT_TAX_REPORT.lines
      .map((line) => line.code)
      .filter((code): code is string => code !== null);
    expect(codes).toHaveLength(50);
    expect(new Set(codes).size).toBe(50);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const byCode = (code: string) => AT_TAX_REPORT.lines.find((line) => line.code === code);
    // A root line is 1, its children 3; an explicit 0 makes children 3 and grandchildren 5.
    expect(byCode('AT_0004')?.hierarchyLevel).toBe(0);
    expect(byCode('AT_000')?.hierarchyLevel).toBe(3);
    expect(byCode('AT_011')?.hierarchyLevel).toBe(5);
    const zmTitle = AT_TAX_REPORT.lines.find(
      (line) => line.xmlid === 'tax_report_line_l10n_at_non_tva_sale_report_title',
    );
    expect(zmTitle?.hierarchyLevel).toBe(1);
    expect(byCode('AT_ZM_IGL')?.hierarchyLevel).toBe(3);
  });

  test('every aggregation reference is a report line code', () => {
    const codes = new Set(
      AT_TAX_REPORT.lines.map((line) => line.code).filter((code): code is string => code !== null),
    );
    for (const line of AT_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      }
    }
  });

  test('expressions use only tax_tags and aggregation', () => {
    const expressions = AT_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(expressions).toHaveLength(72);
    expect(new Set(expressions.map((expression) => expression.engine))).toEqual(
      new Set(['tax_tags', 'aggregation']),
    );
    for (const expression of expressions) {
      expect(expression.subformula).toBeNull();
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.carryoverTarget).toBeNull();
      expect(expression.references.accountCodes).toEqual([]);
    }
  });

  test('a tax_tags expression names the tag Odoo creates from it', () => {
    const expression = AT_TAX_REPORT.lines
      .find((line) => line.code === 'AT_022')
      ?.expressions.find(
        (candidate) => candidate.xmlid === 'tax_report_line_l10n_at_tva_line_4_14_base_tag',
      );
    expect(expression).toMatchObject({
      label: 'base',
      engine: 'tax_tags',
      formula: '-KZ 022 Bemessungsgrundlage',
      references: { tags: ['KZ 022 Bemessungsgrundlage'], lineCodes: [], accountCodes: [] },
    });
  });

  test('foldability is the complete-data computation', () => {
    const byFoldability = (value: string) =>
      AT_TAX_REPORT.lines.filter((line) => line.foldability === value).map((line) => line.xmlid);
    expect(byFoldability('never_unfolded')).toEqual([
      'tax_report_line_l10n_at_tva_line_4_17',
      'tax_report_line_l10n_at_tva_line_4_27',
      'tax_report_line_l10n_at_tva_line_5_13',
      'tax_report_line_l10n_at_tva_line_7',
    ]);
    expect(byFoldability('always_unfolded')).toHaveLength(59);
    expect(byFoldability('foldable')).toEqual([]);
  });
});
