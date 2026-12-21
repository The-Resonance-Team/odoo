import { describe, expect, test } from 'bun:test';

import {
  MZ_REPORT_COUNTS,
  MZ_TAX_REPORT,
  mzReportTagNames,
  type MzReportExpression,
  type MzReportLine,
} from '@odoo/addon-l10n-mz';

const lineByXmlid = new Map(MZ_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
const line = (xmlid: string): MzReportLine => {
  const found = lineByXmlid.get(xmlid);
  if (!found) throw new Error(`missing line ${xmlid}`);
  return found;
};
const expression = (lineXmlid: string): MzReportExpression =>
  line(lineXmlid).expressions[0] as MzReportExpression;

describe('MZ tax report (l10n_mz data/tax_report.xml)', () => {
  test('pins the generated counts', () => {
    expect(MZ_REPORT_COUNTS).toEqual({
      reports: 1,
      columns: 1,
      lines: 33,
      rootLines: 3,
      expressions: 23,
      explicitExpressions: 19,
      taxTagExpressions: 10,
      aggregationExpressions: 8,
      externalExpressions: 5,
      tagNames: 10,
      aggregationLineCodes: 18,
    });
  });

  test('keeps the report header', () => {
    expect(MZ_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_mz_tax_report',
      name: { en_US: 'Tax Report' },
      countryRef: 'base.mz',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(MZ_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'l10n_mz_tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance' },
        expressionLabel: 'balance',
        figureType: null,
      },
    ]);
  });

  test('assigns the XML loader sequences in document order', () => {
    expect(MZ_TAX_REPORT.lines[0]?.sequence).toBe(30);
    expect(MZ_TAX_REPORT.lines.at(-1)?.sequence).toBe(350);
    MZ_TAX_REPORT.lines.forEach((row, index) => expect(row.sequence).toBe(30 + index * 10));
  });

  test('computes hierarchy levels from the frame roots', () => {
    expect(
      MZ_TAX_REPORT.lines.filter((row) => row.parentXmlid === null).map((row) => row.xmlid),
    ).toEqual([
      'l10n_mz_tax_report_frame_5',
      'l10n_mz_tax_report_frame_6',
      'l10n_mz_tax_report_frame_7',
    ]);
    expect(line('l10n_mz_tax_report_frame_5').hierarchyLevel).toBe(0);
    expect(line('l10n_mz_tax_report_line_1').hierarchyLevel).toBe(3);
    expect(line('l10n_mz_tax_report_field_1').hierarchyLevel).toBe(5);
    expect(line('l10n_mz_tax_report_field_18').hierarchyLevel).toBe(3);
  });

  test('every parent line resolves', () => {
    for (const row of MZ_TAX_REPORT.lines) {
      if (row.parentXmlid) expect(lineByXmlid.has(row.parentXmlid)).toBe(true);
    }
  });

  test('line codes are unique and every aggregation reference resolves', () => {
    const codes = MZ_TAX_REPORT.lines.flatMap((row) => (row.code === null ? [] : [row.code]));
    expect(new Set(codes).size).toBe(codes.length);
    const known = new Set(codes);
    for (const row of MZ_TAX_REPORT.lines) {
      for (const expr of row.expressions) {
        for (const code of expr.references.lineCodes) expect(known.has(code)).toBe(true);
      }
    }
  });

  test('tax_tags expressions name the tags the tax report creates', () => {
    expect(mzReportTagNames()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(expression('l10n_mz_tax_report_field_1')).toMatchObject({
      xmlid: 'l10n_mz_tax_report_1_tag',
      label: 'balance',
      engine: 'tax_tags',
      formula: '-1',
      references: { tags: ['1'], lineCodes: [], accountCodes: [] },
    });
    // The sign lives in the formula, not in the tag name (account_account_tag.py:87-95).
    expect(expression('l10n_mz_tax_report_field_5').references.tags).toEqual(['5']);
  });

  test('the aggregation_formula inverse becomes a balance expression', () => {
    const field11 = expression('l10n_mz_tax_report_field_11');
    expect(field11).toEqual({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula: 'MZ_TR_F_1.balance + MZ_TR_F_3.balance + MZ_TR_F_4.balance',
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: {
        tags: [],
        lineCodes: ['MZ_TR_F_1', 'MZ_TR_F_3', 'MZ_TR_F_4'],
        accountCodes: [],
      },
    });
    expect(expression('l10n_mz_tax_report_field_20').formula).toBe(
      'MZ_TR_F_18.balance + MZ_TR_F_19.balance',
    );
  });

  test('explicit expressions keep their subformulas and scopes', () => {
    expect(expression('l10n_mz_tax_report_field_14')).toMatchObject({
      xmlid: 'l10n_mz_tax_report_14_balance',
      engine: 'aggregation',
      formula: 'MZ_TR_F_13.balance - MZ_TR_F_12.balance',
      subformula: 'if_above(MZN(0))',
      dateScope: 'strict_range',
    });
    expect(expression('l10n_mz_tax_report_field_16')).toMatchObject({
      engine: 'external',
      formula: 'sum',
      subformula: 'editable;rounding=0',
    });
  });

  test('foldability follows children then engine', () => {
    expect(line('l10n_mz_tax_report_frame_5').foldability).toBe('always_unfolded');
    expect(line('l10n_mz_tax_report_field_1').foldability).toBe('always_unfolded');
    expect(line('l10n_mz_tax_report_field_11').foldability).toBe('never_unfolded');
    expect(line('l10n_mz_tax_report_field_16').foldability).toBe('never_unfolded');
    const tally = { always_unfolded: 0, never_unfolded: 0, foldable: 0 };
    for (const row of MZ_TAX_REPORT.lines) tally[row.foldability] += 1;
    expect(tally).toEqual({ always_unfolded: 20, never_unfolded: 13, foldable: 0 });
  });
});
