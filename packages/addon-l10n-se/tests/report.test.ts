import { describe, expect, test } from 'bun:test';

import { SE_TAX_REPORT, type SeReportExpression } from '@odoo/addon-l10n-se';

const expressions: readonly SeReportExpression[] = SE_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const expressionByXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const lineByCode = new Map(SE_TAX_REPORT.lines.map((line) => [line.code, line]));

const expression = (xmlid: string): SeReportExpression => {
  const found = expressionByXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};

describe('SE Skatterapport structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts', () => {
    expect(SE_TAX_REPORT.columns).toHaveLength(1);
    expect(SE_TAX_REPORT.lines).toHaveLength(38);
    expect(expressions).toHaveLength(28);
    expect(expressions.filter((row) => row.engine === 'tax_tags')).toHaveLength(28);
    expect(SE_TAX_REPORT.lines.filter((line) => line.aggregationFormula !== null)).toHaveLength(10);
  });

  test('header, refs and auto_sequence order', () => {
    expect(SE_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'Skatterapport' },
      countryRef: 'base.se',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(SE_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'tax_report_balance',
      sequence: 20,
      name: { en_US: 'Balance' },
      expressionLabel: 'balance',
    });
    expect(SE_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      SE_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('the line tree is complete', () => {
    expect(SE_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(9);
    const lineXmlids = new Set(SE_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of SE_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
      expect(line.hierarchyLevel).toBe(0);
    }
    expect(lineByCode.get('se_49')?.parentXmlid).toBe('tax_report_title_vat_debt_credit');
    expect(lineByCode.get('se_05')?.parentXmlid).toBe('tax_report_title_sales');
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(lineByCode.get('se_a')?.foldability).toBe('always_unfolded');
    expect(lineByCode.get('se_05')?.foldability).toBe('always_unfolded');
    expect(lineByCode.get('se_49')?.foldability).toBe('never_unfolded');
    expect(
      SE_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(1);
  });

  test('formulas are verbatim', () => {
    expect(expression('tax_report_line_05_tag').formula).toBe('-se_05');
    expect(expression('tax_report_line_10_tag').formula).toBe('-se_10');
    expect(expression('tax_report_line_48_tag').formula).toBe('se_48');
    expect(lineByCode.get('se_a')?.aggregationFormula).toBe(
      'se_05.balance + se_06.balance + se_07.balance + se_08.balance',
    );
    expect(lineByCode.get('se_g')?.aggregationFormula).toBe(
      'se_b.balance+se_i.balance+se_d.balance-se_f.balance',
    );
    expect(lineByCode.get('se_49')?.aggregationFormula).toBe(
      'se_b.balance+se_i.balance+se_d.balance-se_f.balance',
    );
  });

  test('tax tag references name the tag each formula reads', () => {
    expect(expression('tax_report_line_05_tag').references.tags).toEqual(['se_05']);
    expect(expression('tax_report_line_10_tag').references.tags).toEqual(['se_10']);
    const tags = expressions.flatMap((row) => row.references.tags);
    expect(new Set(tags).size).toBe(28);
  });

  test('aggregation shortcuts name the line codes they read', () => {
    expect(lineByCode.get('se_a')?.aggregationLineCodes).toEqual([
      'se_05',
      'se_06',
      'se_07',
      'se_08',
    ]);
    expect(lineByCode.get('se_g')?.aggregationLineCodes).toEqual(['se_b', 'se_i', 'se_d', 'se_f']);
    const codes = new Set(SE_TAX_REPORT.lines.flatMap((line) => line.aggregationLineCodes));
    expect(codes.size).toBe(32);
    for (const code of codes) expect(lineByCode.has(code)).toBe(true);
  });

  test('every expression has a unique xmlid and a known label', () => {
    expect(new Set(expressions.map((row) => row.xmlid)).size).toBe(28);
    for (const row of expressions) expect(row.label).toBe('balance');
    expect(expressions.every((row) => row.subformula === null)).toBe(true);
    expect(expressions.every((row) => row.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((row) => row.carryoverTarget === null)).toBe(true);
  });
});
