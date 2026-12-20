import { describe, expect, test } from 'bun:test';

import { HR_TAX_REPORT, type HrReportExpression } from '@odoo/addon-l10n-hr';

const expressions: readonly HrReportExpression[] = HR_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): HrReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly HrReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('HR PDV tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 54 lines, 85 expressions', () => {
    expect(HR_TAX_REPORT.xmlid).toBe('tax_report');
    expect(HR_TAX_REPORT.columns).toHaveLength(2);
    expect(HR_TAX_REPORT.lines).toHaveLength(54);
    expect(expressions).toHaveLength(85);
    expect(byEngine('tax_tags')).toHaveLength(69);
    expect(byEngine('aggregation')).toHaveLength(14);
    expect(byEngine('account_codes')).toHaveLength(2);
  });

  test('the report header keeps the XML values', () => {
    expect(HR_TAX_REPORT.name).toEqual({
      en_US: 'Tax Report',
      hr_HR: 'Porezno Izvješće',
    });
    expect(HR_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(HR_TAX_REPORT.countryRef).toBe('base.hr');
    expect(HR_TAX_REPORT.allowForeignVat).toBe(true);
    expect(HR_TAX_REPORT.availabilityCondition).toBe('country');
    expect(HR_TAX_REPORT.sequence).toBe(10);
  });

  test('columns keep label, order and the monetary default', () => {
    expect(HR_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'tax_base',
      'tax_amount',
    ]);
    expect(HR_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(HR_TAX_REPORT.columns.map((column) => column.figureType)).toEqual([
      'monetary',
      'monetary',
    ]);
    expect(HR_TAX_REPORT.columns[0]?.name).toEqual({
      en_US: 'Tax base',
      hr_HR: 'Porezna osnovica',
    });
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(HR_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(54);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(85);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(HR_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of HR_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(HR_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(8);
    expect(new Set(HR_TAX_REPORT.lines.flatMap((line) => line.parentXmlid ?? [])).size).toBe(6);
    expect(HR_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      HR_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
  });

  test('hierarchy levels are the effective compute values', () => {
    const byCode = new Map(HR_TAX_REPORT.lines.map((line) => [line.code, line]));
    expect(byCode.get('c_I_total')?.hierarchyLevel).toBe(0);
    expect(byCode.get('hr01')?.hierarchyLevel).toBe(3);
    expect(byCode.get('')?.hierarchyLevel).toBe(1);
    expect(byCode.get('')?.parentXmlid).toBeNull();
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(
      HR_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual(['c_0_total', 'hr41', 'hr42', 'hr45', 'hr46']);
    expect(
      HR_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(49);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('tax_report_line_I_10_tag_column1').formula).toBe('-I.10_base');
    expect(expr('tax_report_line_I_0_tag_column1').formula).toBe(
      'hr01.tax_base + hr02.tax_base + hr03.tax_base + hr04.tax_base + hr05.tax_base + hr06.tax_base + hr07.tax_base + hr08.tax_base + hr09.tax_base + hr10.tax_base ',
    );
    expect(expr('tax_report_line_VI_2_tag_column2').formula).toBe(
      '-hr41.tax_amount + hr42.tax_amount - hr43.tax_amount + hr44.tax_amount',
    );
    expect(expr('tax_report_line_VI_2_tag_column2').subformula).toBe('if_above(HRK(0))');
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
  });

  test('references follow the engine code', () => {
    const lineCodes = new Set(HR_TAX_REPORT.lines.map((line) => line.code));
    for (const expression of byEngine('aggregation')) {
      for (const code of expression.references.lineCodes) {
        expect(lineCodes.has(code)).toBe(true);
      }
    }
    expect(expr('tax_report_line_I_0_tag_column1').references.lineCodes).toEqual([
      'hr01',
      'hr02',
      'hr03',
      'hr04',
      'hr05',
      'hr06',
      'hr07',
      'hr08',
      'hr09',
      'hr10',
    ]);
    const tagReferences = new Set(byEngine('tax_tags').flatMap((e) => e.references.tags));
    expect(tagReferences.size).toBe(69);
    // The report also names three tags no HR tax repartition line uses.
    expect(tagReferences.has('II.14_base')).toBe(true);
    expect(tagReferences.has('III.15_tax')).toBe(true);
  });

  test('the two account_codes expressions name prefixes 1407 and 2407', () => {
    const accountCodeExpressions = byEngine('account_codes');
    expect(accountCodeExpressions.map((expression) => expression.formula)).toEqual([
      '1407',
      '-2407',
    ]);
    expect(
      accountCodeExpressions.flatMap((expression) => expression.references.accountCodes),
    ).toEqual(['1407', '2407']);
  });
});
