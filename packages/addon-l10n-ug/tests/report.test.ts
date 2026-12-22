import { describe, expect, test } from 'bun:test';

import {
  flattenUgReportLines,
  UG_REPORT_COUNTS,
  UG_TAX_REPORTS,
  UG_TAX_TAG_NAMES,
  type UgReportExpression,
  type UgReportLine,
} from '@odoo/addon-l10n-ug';

const allLines = UG_TAX_REPORTS.flatMap((report) => flattenUgReportLines(report));
const allExpressions: UgReportExpression[] = allLines.flatMap((line) => line.expressions);
const byXmlid = new Map(allExpressions.map((expr) => [expr.xmlid, expr]));
const lineByXmlid = new Map(allLines.map((line) => [line.xmlid, line]));

const collectOrders = (): number[] => {
  const orders: number[] = [];
  const walkLines = (lines: readonly UgReportLine[]): void => {
    for (const line of lines) {
      orders.push(line.documentOrder);
      for (const expr of line.expressions) orders.push(expr.documentOrder);
      walkLines(line.children);
    }
  };
  for (const report of UG_TAX_REPORTS) {
    orders.push(report.documentOrder);
    for (const column of report.columns) orders.push(column.documentOrder);
    walkLines(report.lines);
  }
  return orders;
};

describe('UG tax report structure (account_tax_report_data.xml)', () => {
  test('counts are pinned by engine', () => {
    expect(UG_REPORT_COUNTS).toEqual({
      reports: 3,
      columns: 4,
      lines: 42,
      expressions: 62,
      tax_tags: 33,
      aggregation: 19,
      external: 10,
    });
    expect(UG_TAX_REPORTS.map((r) => r.xmlid)).toEqual([
      'section_CD',
      'section_F',
      'tax_report_ug',
    ]);
  });

  test('the root report is the generic tax report with two section reports', () => {
    const root = UG_TAX_REPORTS.find((r) => r.xmlid === 'tax_report_ug');
    expect(root?.rootReportRef).toBe('account.generic_tax_report');
    expect(root?.useSections).toBe(true);
    expect(root?.sectionReportRefs).toEqual(['section_CD', 'section_F']);
    expect(root?.lines).toEqual([]);
    for (const report of UG_TAX_REPORTS) {
      expect(report.countryRef).toBe('base.ug');
      expect(report.allowForeignVat).toBe(true);
      expect(report.availabilityCondition).toBe('country');
    }
    expect(UG_TAX_REPORTS.find((r) => r.xmlid === 'section_CD')?.columns).toHaveLength(2);
    expect(UG_TAX_REPORTS.find((r) => r.xmlid === 'section_F')?.columns).toHaveLength(2);
  });

  test('sequences are 0 everywhere: plain <odoo>, no auto_sequence', () => {
    for (const report of UG_TAX_REPORTS) {
      expect(report.sequence).toBe(0);
      expect(report.columns.every((column) => column.sequence === 0)).toBe(true);
    }
    expect(allLines.every((line) => line.sequence === 0)).toBe(true);
  });

  test('document order is the XML order, complete and unique', () => {
    const orders = collectOrders();
    expect(orders).toHaveLength(3 + 4 + 42 + 62);
    expect([...orders].sort((a, b) => a - b)).toEqual(
      Array.from({ length: orders.length }, (_v, i) => i + 1),
    );
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    expect(lineByXmlid.get('C')?.hierarchyLevel).toBe(0);
    expect(lineByXmlid.get('C1')?.hierarchyLevel).toBe(3);
    expect(lineByXmlid.get('C9')?.hierarchyLevel).toBe(3);
    expect(lineByXmlid.get('C9_i')?.hierarchyLevel).toBe(5);
    expect(lineByXmlid.get('D')?.hierarchyLevel).toBe(0);
    expect(lineByXmlid.get('D21_iv')?.hierarchyLevel).toBe(5);
    expect(lineByXmlid.get('F')?.hierarchyLevel).toBe(0);
    expect(lineByXmlid.get('F33')?.hierarchyLevel).toBe(3);
    expect(lineByXmlid.get('F33_a')?.hierarchyLevel).toBe(5);
  });

  test('parents and foldability follow the tree and _compute_foldability', () => {
    for (const line of allLines) {
      for (const child of line.children) expect(child.parentXmlid).toBe(line.xmlid);
    }
    // Children => always unfolded; aggregation/external leaf => never; else always.
    expect(lineByXmlid.get('C')?.foldability).toBe('always_unfolded');
    expect(lineByXmlid.get('C1')?.foldability).toBe('always_unfolded');
    expect(lineByXmlid.get('C8')?.foldability).toBe('never_unfolded');
    expect(lineByXmlid.get('F31')?.foldability).toBe('never_unfolded');
    expect(lineByXmlid.get('F33')?.foldability).toBe('always_unfolded');
    expect(lineByXmlid.get('FM')?.foldability).toBe('never_unfolded');
  });

  test('columns and expressions keep their XML values and defaults', () => {
    const columns = UG_TAX_REPORTS.flatMap((report) => report.columns);
    expect(columns.map((c) => `${c.xmlid}:${c.expressionLabel}`)).toEqual([
      'section_CD_base:base',
      'section_CD_tax:tax',
      'section_F_base:disallowed',
      'section_F_tax:allowed',
    ]);
    expect(columns.every((c) => c.figureType === 'monetary')).toBe(true);
    for (const expr of allExpressions) {
      expect(expr.dateScope).toBe('strict_range');
      expect(expr.carryoverTarget).toBeNull();
    }
    expect(byXmlid.get('FM_tax')?.figureType).toBe('boolean');
    expect(byXmlid.get('FM_tax')?.subformula).toBe('editable');
    expect(byXmlid.get('F31_normal_tax')?.subformula).toBe('ignore_zero_division');
    expect(byXmlid.get('F31_normal_tax_result_cross_part1')?.subformula).toBe(
      'cross_report(l10n_ug.section_CD)',
    );
  });

  test('verbatim formulas and their references', () => {
    expect(byXmlid.get('C10_tax')?.formula).toBe(
      'UG_TAX_C8.tax + UG_TAX_C9_i.tax + UG_TAX_C9_ii.tax + UG_TAX_C9_iii.tax + UG_TAX_C9_iv.tax + UG_TAX_C9_v.tax',
    );
    expect(byXmlid.get('C10_tax')?.references.lineCodes).toEqual([
      'UG_TAX_C8',
      'UG_TAX_C9_i',
      'UG_TAX_C9_ii',
      'UG_TAX_C9_iii',
      'UG_TAX_C9_iv',
      'UG_TAX_C9_v',
    ]);
    expect(byXmlid.get('D22_tax')?.formula).toBe(
      'UG_TAX_D20.tax + UG_TAX_D21_i.tax - UG_TAX_D21_ii.tax + UG_TAX_D21_iii.tax + UG_TAX_D21_iv.tax',
    );
    expect(byXmlid.get('C1_base')?.formula).toBe('-C1_base');
    expect(byXmlid.get('C1_base')?.references.tags).toEqual(['C1_base']);
    expect(byXmlid.get('D11_base')?.references.tags).toEqual(['D11_base']);
    expect(byXmlid.get('F31_tax')?.references.lineCodes).toEqual(['UG_TAX_FM', 'UG_TAX_F31']);
    expect(allExpressions.every((e) => e.references.accountCodes.length === 0)).toBe(true);
  });

  test('every report tax tag is a bundle tag except the documented D12_base', () => {
    const reportTags = new Set(allExpressions.flatMap((expr) => expr.references.tags));
    const bundleTags = new Set(UG_TAX_TAG_NAMES);
    const reportOnly = [...reportTags].filter((tag) => !bundleTags.has(tag));
    expect(reportOnly).toEqual(['D12_base']);
    expect(reportTags.size).toBe(33);
  });
});
