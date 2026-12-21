import { describe, expect, test } from 'bun:test';

import {
  MN_TAX_TAG_NAMES,
  MN_VAT_REPORT,
  MN_VAT_REPORT_LINE_BY_CODE,
  MN_VAT_REPORT_TAG_NAMES,
} from '@odoo/addon-l10n-mn';

describe('MN VAT repayment report structure (vat_report.xml)', () => {
  test('header: name, country, root report, auto sequence and multi-company filter', () => {
    expect(MN_VAT_REPORT.xmlid).toBe('account_report_vat_report');
    expect(MN_VAT_REPORT.name.en_US).toBe('VAT Repayment Report');
    expect(MN_VAT_REPORT.name.mn_MN).toBe('НӨАТ-ын тайлан');
    expect(MN_VAT_REPORT.countryRef).toBe('base.mn');
    expect(MN_VAT_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(MN_VAT_REPORT.sequence).toBe(10);
    expect(MN_VAT_REPORT.filterMultiCompany).toBe('tax_units');
  });

  test('the single column gets auto sequence 20 and the monetary default', () => {
    expect(MN_VAT_REPORT.columns).toHaveLength(1);
    const column = MN_VAT_REPORT.columns[0];
    expect(column?.sequence).toBe(20);
    expect(column?.expressionLabel).toBe('balance');
    expect(column?.figureType).toBe('monetary');
    expect(column?.name).toEqual({ en_US: 'Balance', mn_MN: 'Үлдэгдэл' });
  });

  test('71 merged lines with auto sequence 30..750 and unique codes', () => {
    expect(MN_VAT_REPORT.lines).toHaveLength(71);
    expect(MN_VAT_REPORT.lines[0]?.sequence).toBe(30);
    expect(MN_VAT_REPORT.lines[70]?.sequence).toBe(750);
    const codes = MN_VAT_REPORT.lines.map((l) => l.code);
    expect(new Set(codes).size).toBe(71);
    expect(MN_VAT_REPORT_LINE_BY_CODE.size).toBe(71);
  });

  test('hierarchy: XML-provided levels win, the rest follow _compute_hierarchy_level', () => {
    expect(MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINEA')?.hierarchyLevel).toBe(0);
    expect(MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE1')?.hierarchyLevel).toBe(3);
    expect(MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE5')?.hierarchyLevel).toBe(5);
    expect(MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE64')?.hierarchyLevel).toBe(3);
  });

  test('a repeated record element updates the same line', () => {
    const line42 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE42');
    // code from the first element, aggregation_formula from the second.
    expect(line42?.xmlid).toBe('vat_report_line42');
    expect(line42?.sequence).toBe(470);
    expect(line42?.aggregationFormula).toBe('VAT_LINE33.balance * 0.10');
    expect(line42?.expressions).toHaveLength(1);
    expect(line42?.expressions[0]?.origin).toBe('aggregation_formula');
    expect(MN_VAT_REPORT.lines.filter((l) => l.xmlid === 'vat_report_line42')).toHaveLength(1);
  });

  test('a repeated expression xmlid keeps one row, moved to its last line', () => {
    const line64 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE64');
    const line65 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE65');
    expect(line64?.expressions).toHaveLength(0);
    expect(line64?.foldability).toBe('always_unfolded');
    expect(line65?.expressions).toHaveLength(1);
    const moved = line65?.expressions[0];
    expect(moved?.xmlid).toBe('vat_report_line64_balance');
    expect(moved?.formula).toBe('VAT_LINE63.balance - VAT_LINE62.balance');
    expect(moved?.subformula).toBe('if_above(MNT(0))');
    expect(moved?.dateScope).toBe('strict_range');
    expect(line65?.foldability).toBe('never_unfolded');
  });

  test('expressions: 45 explicit plus 19 generated from aggregation_formula', () => {
    const all = MN_VAT_REPORT.lines.flatMap((l) => l.expressions);
    expect(all.filter((e) => e.origin === 'xml')).toHaveLength(45);
    expect(all.filter((e) => e.origin === 'aggregation_formula')).toHaveLength(19);
    expect(all).toHaveLength(64);
  });

  test('tax tag references strip the leading sign', () => {
    const line2 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE2')?.expressions[0];
    expect(line2?.engine).toBe('tax_tags');
    expect(line2?.formula).toBe('-TT3a[2]');
    expect(line2?.references.tags).toEqual(['TT3a[2]']);
    const line32 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE32')?.expressions[0];
    expect(line32?.references.tags).toEqual(['TT3a[32]']);
  });

  test('aggregation references read every line code in the formula', () => {
    const line3 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE3')?.expressions[0];
    expect(line3?.references.lineCodes).toEqual(['VAT_LINE4', 'VAT_LINE10', 'VAT_LINE29']);
    const line26 = MN_VAT_REPORT_LINE_BY_CODE.get('VAT_LINE26')?.expressions[0];
    expect(line26?.references.lineCodes).toEqual(['VAT_LINE25']);
  });

  test('every referenced line code exists in the report', () => {
    for (const line of MN_VAT_REPORT.lines) {
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) {
          expect(MN_VAT_REPORT_LINE_BY_CODE.has(code)).toBe(true);
        }
      }
    }
  });

  test('report tag names are unique, sorted and include the VAT return boxes', () => {
    expect(MN_VAT_REPORT_TAG_NAMES).toEqual([...MN_VAT_REPORT_TAG_NAMES].sort());
    expect(new Set(MN_VAT_REPORT_TAG_NAMES).size).toBe(MN_VAT_REPORT_TAG_NAMES.length);
    expect(MN_VAT_REPORT_TAG_NAMES).toContain('TT3a[2]');
    expect(MN_VAT_REPORT_TAG_NAMES).toContain('TT3a[32]');
    expect(MN_VAT_REPORT_TAG_NAMES).toContain('TT3a[61]');
  });

  test('the report reads every tax tag and four report-only boxes', () => {
    const taxTags = new Set(MN_TAX_TAG_NAMES);
    const reportTags = new Set(MN_VAT_REPORT_TAG_NAMES);
    for (const tag of taxTags) expect(reportTags.has(tag)).toBe(true);
    expect([...reportTags].filter((t) => !taxTags.has(t)).sort()).toEqual([
      'TT3a[58]',
      'TT3a[59]',
      'TT3a[60]',
      'TT3a[61]',
    ]);
  });
});
