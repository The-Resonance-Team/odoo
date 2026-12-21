import { describe, expect, test } from 'bun:test';

import { UY_TAG_NAMES, UY_TAX_REPORT, type UyReportExpression } from '@odoo/addon-l10n-uy';

const expressions: readonly UyReportExpression[] = UY_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): UyReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly UyReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('UY tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 26 lines, 20 expressions', () => {
    expect(UY_TAX_REPORT.columns).toHaveLength(1);
    expect(UY_TAX_REPORT.lines).toHaveLength(26);
    expect(expressions).toHaveLength(20);
    expect(byEngine('tax_tags')).toHaveLength(18);
    expect(byEngine('external')).toHaveLength(2);
    expect(byEngine('aggregation')).toHaveLength(0);
    expect(byEngine('text')).toHaveLength(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(UY_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(26);
    // The two root lines have no code, so 25 distinct codes.
    expect(new Set(UY_TAX_REPORT.lines.map((line) => line.code)).size).toBe(25);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(20);
    for (const line of UY_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      UY_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual([
      '',
      'BASE_IMPONIBLE_COMPRAS',
      'BASE_IMPONIBLE_VENTAS',
      '',
      'IVA_COMPRAS__PAGADO',
      'IVA_VENTAS__PERCIBIDO',
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(UY_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of UY_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(UY_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(2);
    expect(UY_TAX_REPORT.sequence).toBe(10);
    expect(UY_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(UY_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      UY_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      UY_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of UY_TAX_REPORT.lines) {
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
      UY_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(2);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_base_impb_vnts_22_tag').formula).toBe('-Base Sales 22%');
    expect(expr('account_tax_report_cmprs_pagdo_tag').formula).toBe('VAT Purchases - paid');
    expect(
      UY_TAX_REPORT.lines.find((line) => line.code === 'BASE_IMPONIBLE_COMPRAS')
        ?.aggregationFormula,
    ).toBe(
      'UYTAX_010101.balance + UYTAX_020101.balance + UYTAX_030101.balance + UYTAX_040101.balance + UYTAX_050101.balance',
    );
    expect(UY_TAX_REPORT.lines.filter((line) => line.aggregationFormula !== null)).toHaveLength(6);
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_cmprs_exnto_iva_formula')).toMatchObject({
      engine: 'external',
      formula: 'sum',
      subformula: 'editable;rounding=2',
      dateScope: 'strict_range',
      carryoverTarget: null,
    });
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(2);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(18);
    expect([...tags].sort()).toEqual([...UY_TAG_NAMES].sort());
  });

  test('no formula reads account codes in this report', () => {
    expect(byEngine('account_codes')).toHaveLength(0);
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('the header keeps the XML configuration', () => {
    expect(UY_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.uy',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(UY_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', es_419: 'Reporte de Impuestos' });
    expect(UY_TAX_REPORT.columns[0]).toMatchObject({
      xmlid: 'tax_report_balance',
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
  });
});
