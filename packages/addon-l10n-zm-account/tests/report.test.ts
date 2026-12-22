import { describe, expect, test } from 'bun:test';

import {
  ZM_TAG_NAMES,
  ZM_TAX_REPORT,
  ZM_REPORT_COUNTS,
  type ZmReportExpression,
} from '@odoo/addon-l10n-zm-account';

const expressions: readonly ZmReportExpression[] = ZM_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(ZM_TAX_REPORT.lines.flatMap((line) => (line.code ? [line.code] : [])));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): ZmReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly ZmReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('ZM VAT Return report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 42 lines, 49 expressions', () => {
    expect(ZM_REPORT_COUNTS).toEqual({ columns: 2, lines: 42, expressions: 49 });
    expect(ZM_TAX_REPORT.columns).toHaveLength(2);
    expect(ZM_TAX_REPORT.lines).toHaveLength(42);
    expect(expressions).toHaveLength(49);
    expect(byEngine('tax_tags')).toHaveLength(28);
    expect(byEngine('aggregation')).toHaveLength(17);
    expect(byEngine('external')).toHaveLength(4);
  });

  test('every record is represented exactly once and the line tree is complete', () => {
    expect(new Set(ZM_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(42);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(49);
    expect(lineCodes.size).toBe(38);
    const lineXmlids = new Set(ZM_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of ZM_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(ZM_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(4);
  });

  test('auto_sequence order: report 10, columns 20-30, lines 40-450', () => {
    expect(ZM_TAX_REPORT.sequence).toBe(10);
    expect(ZM_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(ZM_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      ZM_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
  });

  test('hierarchy levels: explicit 0 for titles, computed 3 for children', () => {
    for (const line of ZM_TAX_REPORT.lines) {
      expect(line.hierarchyLevel).toBe(line.parentXmlid === null ? 0 : 3);
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    const counts = { always_unfolded: 0, never_unfolded: 0, foldable: 0 };
    for (const line of ZM_TAX_REPORT.lines) counts[line.foldability] += 1;
    expect(counts).toEqual({ always_unfolded: 24, never_unfolded: 18, foldable: 0 });
    for (const line of ZM_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      const hasChildren = ZM_TAX_REPORT.lines.some((child) => child.parentXmlid === line.xmlid);
      expect(line.foldability).toBe(
        hasChildren ? 'always_unfolded' : aggregates ? 'never_unfolded' : 'always_unfolded',
      );
    }
  });

  test('formulas are verbatim, including sign, spacing and parentheses', () => {
    expect(expr('zm_tax_report_line_08_no_vat').formula).toBe('-zm_vat_08_no_vat');
    expect(expr('zm_tax_report_line_39a_vat').formula).toBe(
      '( zm_vat_16.no_vat / zm_vat_22.no_vat ) * zm_vat_30.vat',
    );
    expect(expr('zm_tax_report_line_40_vat').formula).toBe(
      '(1 - zm_vat_39.vat) * zm_vat_37.vat + zm_vat_39.vat * ((zm_vat_39a.no_vat * zm_vat_39a.vat) + ((1 - zm_vat_39a.no_vat) * zm_vat_39b.vat))',
    );
    expect(expr('zm_tax_report_line_44_vat').formula).toBe('-zm_vat_44_vat');
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(
      expressions
        .filter((expression) => expression.subformula !== null)
        .map((expression) => [expression.xmlid, expression.subformula]),
    ).toEqual([
      ['zm_tax_report_line_37_vat', 'editable'],
      ['zm_tax_report_line_38_no_vat', 'editable'],
      ['zm_tax_report_line39selection_vat', 'editable'],
      ['zm_tax_report_line_39a_no_vat', 'editable'],
      ['zm_tax_report_line_39a_vat', 'ignore_zero_division'],
      ['zm_tax_report_line_39b_vat', 'ignore_zero_division'],
    ]);
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(28);
    const bundleTags = new Set(ZM_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'zm_vat_17_no_vat',
      'zm_vat_17_vat',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('zm_tax_report_line_39a_vat').references.lineCodes).toEqual([
      'zm_vat_16',
      'zm_vat_22',
      'zm_vat_30',
    ]);
    expect(expr('zm_tax_report_line_40_vat').references.lineCodes).toEqual([
      'zm_vat_39',
      'zm_vat_37',
      'zm_vat_39a',
      'zm_vat_39b',
    ]);
  });

  test('no formula reads account codes in this report', () => {
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('external expressions are editable values', () => {
    expect(
      byEngine('external').map((expression) => [
        expression.xmlid,
        expression.formula,
        expression.subformula,
        expression.figureType,
      ]),
    ).toEqual([
      ['zm_tax_report_line_37_vat', 'sum', 'editable', null],
      ['zm_tax_report_line_38_no_vat', 'sum', 'editable', null],
      ['zm_tax_report_line39selection_vat', 'most_recent', 'editable', 'boolean'],
      ['zm_tax_report_line_39a_no_vat', 'most_recent', 'editable', 'boolean'],
    ]);
  });

  test('the header and columns keep the XML configuration', () => {
    expect(ZM_TAX_REPORT).toMatchObject({
      xmlid: 'zm_tax_report',
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.zm',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(ZM_TAX_REPORT.name).toEqual({ en_US: 'VAT Return' });
    expect(ZM_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'zm_tax_report_no_vat',
        sequence: 20,
        name: { en_US: 'a. VAT Exclusive Value' },
        expressionLabel: 'no_vat',
        figureType: null,
      },
      {
        xmlid: 'zm_tax_report_vat',
        sequence: 30,
        name: { en_US: 'b. VAT' },
        expressionLabel: 'vat',
        figureType: null,
      },
    ]);
  });
});
