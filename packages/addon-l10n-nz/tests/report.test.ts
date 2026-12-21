import { describe, expect, test } from 'bun:test';

import { NZ_GST_REPORT, NZ_TAX_TAG_NAMES, type NzReportLine } from '@odoo/addon-l10n-nz';

// Expected values transcribed from odoo-old @67611077d3ee,
// addons/l10n_nz/data/account_tax_report_data.xml and the ORM code cited in
// lib/report.ts.
const byXmlid = (xmlid: string): NzReportLine => {
  const line = NZ_GST_REPORT.lines.find((row) => row.xmlid === xmlid);
  if (!line) throw new Error(`missing line ${xmlid}`);
  return line;
};

describe('NZ GST report structure (l10n_nz account_tax_report_data.xml)', () => {
  test('report header and single column', () => {
    expect(NZ_GST_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'GST Report' },
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.nz',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(NZ_GST_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        name: { en_US: 'Balance' },
        expressionLabel: 'balance',
        figureType: 'monetary',
        sequence: 20,
      },
    ]);
  });

  test('counts: 15 lines and 7 expressions', () => {
    expect(NZ_GST_REPORT.lines).toHaveLength(15);
    expect(NZ_GST_REPORT.lines.reduce((n, line) => n + line.expressions.length, 0)).toBe(7);
  });

  test('sequences are the shared auto_sequence counter: lines 30-170 step 10', () => {
    expect(NZ_GST_REPORT.lines.map((line) => line.sequence)).toEqual([
      30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170,
    ]);
  });

  test('hierarchy levels: XML values win, children compute +3 then +2', () => {
    expect(byXmlid('tax_report_sale_and_income').hierarchyLevel).toBe(0);
    expect(byXmlid('tax_report_purchases_and_expenses').hierarchyLevel).toBe(0);
    expect(byXmlid('tax_report_box15').hierarchyLevel).toBe(0);
    expect(byXmlid('tax_report_box5').hierarchyLevel).toBe(3);
    expect(byXmlid('tax_report_box13').hierarchyLevel).toBe(3);
    expect(byXmlid('tax_report_box13_tags').hierarchyLevel).toBe(5);
    expect(byXmlid('tax_report_box13_manual').hierarchyLevel).toBe(5);
  });

  test('foldability follows _compute_foldability with shortcut aggregation lines', () => {
    expect(byXmlid('tax_report_sale_and_income').foldability).toBe('always_unfolded');
    expect(byXmlid('tax_report_box5').foldability).toBe('always_unfolded');
    expect(byXmlid('tax_report_box7').foldability).toBe('never_unfolded');
    expect(byXmlid('tax_report_box8').foldability).toBe('never_unfolded');
    expect(byXmlid('tax_report_box13').foldability).toBe('always_unfolded');
    expect(byXmlid('tax_report_box13_manual').foldability).toBe('never_unfolded');
    expect(byXmlid('tax_report_box15').foldability).toBe('never_unfolded');
  });

  test('aggregation formulas are carried verbatim', () => {
    expect(
      Object.fromEntries(
        NZ_GST_REPORT.lines
          .filter((line) => line.aggregationFormula !== null)
          .map((line) => [line.xmlid, line.aggregationFormula]),
      ),
    ).toEqual({
      tax_report_sale_and_income: 'NZBOX5.balance + NZBOX9.balance',
      tax_report_box7: 'NZBOX5.balance - NZBOX6.balance',
      tax_report_box8: '(NZBOX7.balance * 3)/23',
      tax_report_box10: 'NZBOX8.balance + NZBOX9.balance',
      tax_report_purchases_and_expenses: 'NZBOX11.balance + NZBOX13.balance',
      tax_report_box12: '(NZBOX11.balance * 3)/23',
      tax_report_box14: 'NZBOX12.balance + NZBOX13.balance',
      tax_report_box15: 'NZBOX10.balance - NZBOX14.balance',
    });
  });

  test('declared expressions: engines, verbatim formulas and references', () => {
    const expressions = Object.fromEntries(
      NZ_GST_REPORT.lines.flatMap((line) =>
        line.expressions.map((expression) => [expression.xmlid, expression]),
      ),
    );
    expect(
      Object.values(expressions).map((expression) => [
        expression.engine,
        expression.label,
        expression.formula,
      ]),
    ).toEqual([
      ['tax_tags', 'balance', '-BOX 5'],
      ['tax_tags', 'balance', '-BOX 6'],
      ['tax_tags', 'balance', 'BOX 9'],
      ['tax_tags', 'balance', 'BOX 11'],
      ['aggregation', 'balance', 'NZBOX13_tags.balance + NZBOX13_manual.balance'],
      ['tax_tags', 'balance', 'BOX 13'],
      ['external', 'balance', 'sum'],
    ]);
    expect(expressions.tax_report_box5_tag?.references.tags).toEqual(['BOX 5']);
    expect(expressions.tax_report_box6_tag?.references.tags).toEqual(['BOX 6']);
    expect(expressions.tax_report_box13_aggregation?.references.lineCodes).toEqual([
      'NZBOX13_tags',
      'NZBOX13_manual',
    ]);
    expect(expressions.tax_report_box13_formula).toMatchObject({
      engine: 'external',
      subformula: 'editable;rounding=2',
      figureType: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: { tags: [], lineCodes: [], accountCodes: [] },
    });
  });

  test('every line parent and aggregation reference exists', () => {
    const xmlids = new Set(NZ_GST_REPORT.lines.map((line) => line.xmlid));
    const codes = new Set(
      NZ_GST_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
    );
    for (const line of NZ_GST_REPORT.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
      for (const code of line.aggregationLineCodes) expect(codes.has(code)).toBe(true);
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      }
    }
    expect(byXmlid('tax_report_box13_tags').parentXmlid).toBe('tax_report_box13');
    expect(byXmlid('tax_report_box13_manual').parentXmlid).toBe('tax_report_box13');
  });

  test('tax tag references: every bundle tag plus the report-only BOX 9', () => {
    const tags = new Set(
      NZ_GST_REPORT.lines.flatMap((line) =>
        line.expressions.flatMap((expression) => expression.references.tags),
      ),
    );
    for (const tag of NZ_TAX_TAG_NAMES) expect(tags.has(tag)).toBe(true);
    expect([...tags].sort()).toEqual(['BOX 11', 'BOX 13', 'BOX 5', 'BOX 6', 'BOX 9']);
    expect(NZ_TAX_TAG_NAMES).not.toContain('BOX 9');
  });
});
