import { describe, expect, test } from 'bun:test';

import {
  MY_TAX_REPORTS,
  myReportAggregationLineCodes,
  myReportLineCodes,
  myReportTaxTagNames,
  myReportUnresolvedLineCodes,
  myReportUnresolvedTaxTagNames,
  type MyReportExpression,
  type MyReportLine,
} from '@odoo/addon-l10n-my';

const lines = (): readonly MyReportLine[] => MY_TAX_REPORTS.flatMap((r) => r.lines);
const expressions = (): readonly MyReportExpression[] =>
  lines().flatMap((line) => line.expressions);
const line = (code: string): MyReportLine => {
  const found = lines().find((l) => l.code === code);
  if (!found) throw new Error(`missing line ${code}`);
  return found;
};

// Structure and values from l10n_my/data/account_tax_report_data.xml.
describe('MY SST-02 report structure', () => {
  test('2 reports, 6 columns, 43 lines, 47 expressions', () => {
    expect(MY_TAX_REPORTS).toHaveLength(2);
    expect(MY_TAX_REPORTS.reduce((n, r) => n + r.columns.length, 0)).toBe(6);
    expect(lines()).toHaveLength(43);
    expect(expressions()).toHaveLength(47);
    expect(new Set(lines().map((l) => l.code)).size).toBe(43);
  });

  test('headers: SST-02 first, then SST-02A under the generic tax report', () => {
    const [main, service] = MY_TAX_REPORTS;
    expect(main?.xmlid).toBe('tax_report_sst_02_b2');
    expect(main?.name).toEqual({ en_US: 'SST-02 (B2, C, D, E)' });
    expect(main?.countryRef).toBe('base.my');
    expect(main?.rootReportRef).toBeNull();
    expect(main?.allowForeignVat).toBe(true);
    expect(main?.availabilityCondition).toBe('country');
    expect(service?.xmlid).toBe('tax_report_sst_02_a_b');
    expect(service?.name).toEqual({ en_US: 'SST-02A (B)' });
    expect(service?.rootReportRef).toBe('account.generic_tax_report');
    expect(service?.countryRef).toBe('base.my');
  });

  test('sequences: auto_sequence 10, 20, ... with the explicit report sequence 2', () => {
    expect(MY_TAX_REPORTS[0]?.sequence).toBe(10);
    expect(MY_TAX_REPORTS[0]?.columns.map((c) => c.sequence)).toEqual([20, 30, 40, 50]);
    expect(MY_TAX_REPORTS[1]?.sequence).toBe(2);
    const all = MY_TAX_REPORTS.flatMap((r) => [
      r.sequence,
      ...r.columns.map((c) => c.sequence),
      ...r.lines.map((l) => l.sequence),
      ...expressionSequences(r),
    ]);
    expect(all).toHaveLength(98);
    expect(new Set(all).size).toBe(98);
    expect(Math.max(...all)).toBe(970);
  });

  test('columns keep their translated names and expression labels', () => {
    expect(MY_TAX_REPORTS[0]?.columns[0]).toEqual({
      xmlid: 'l10n_my_tax_report_sst_02_b2_balance_a',
      sequence: 20,
      name: { en_US: 'At Rate', ms_MY: 'Berkadar' },
      expressionLabel: 'balance_a',
      figureType: 'monetary',
    });
    expect(MY_TAX_REPORTS[0]?.columns.map((c) => c.expressionLabel)).toEqual([
      'balance_a',
      'balance_b',
      'balance_c',
      'balance_d',
    ]);
  });

  test('lines nest by children_ids and every code is unique', () => {
    expect(line('SST02_B2').parentXmlid).toBeNull();
    expect(line('SST02_TVTPR').parentXmlid).toBe('l10n_my_sst_part_b2');
    expect(line('SST02_5').parentXmlid).toBe('l10n_my_sst_taxable_per_rate');
    expect(line('SST02_6').parentXmlid).toBe('l10n_my_sst_services_other_than_group_h');
    const hierarchy = [line('SST02_B2'), line('SST02_TVTPR'), line('SST02_5')].map(
      (l) => l.hierarchyLevel,
    );
    expect(hierarchy).toEqual([0, 1, 3]);
  });

  test('foldability follows _compute_foldability (no groupby)', () => {
    expect(line('SST02_B2').foldability).toBe('always_unfolded'); // has children
    expect(line('SST02_5').foldability).toBe('always_unfolded'); // tax_tags only
    expect(line('SST02_SED').foldability).toBe('never_unfolded'); // external
    expect(line('SST02_SAD').foldability).toBe('never_unfolded'); // aggregation
  });

  test('expressions keep verbatim formulas, default date scope and no carryover', () => {
    for (const expression of expressions()) {
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.carryoverTarget).toBeNull();
      expect(expression.subformula === null || typeof expression.subformula === 'string').toBe(
        true,
      );
    }
    const taxable5 = line('SST02_5').expressions;
    expect(taxable5.map((e) => [e.label, e.engine, e.formula])).toEqual([
      ['balance_c', 'tax_tags', '-SST02_11A_C'],
      ['balance_d', 'tax_tags', '-SST02_11A_D'],
    ]);
    expect(line('SST02_SAD').expressions[0]?.formula).toBe(
      'SST02_SAD.sub_balance_5 * 0.02 + SST02_SAD.sub_balance_10 * 0.04',
    );
    expect(line('SST02_SED').expressions[0]?.subformula).toBe('editable;rounding=2');
    expect(
      line('SST02_ARPL').expressions.some((e) => e.subformula === 'ignore_zero_division'),
    ).toBe(true);
  });
});

describe('report reference helpers', () => {
  test('every tax tag read by a formula exists in the MY tax bundle', () => {
    expect(myReportTaxTagNames()).toHaveLength(35);
    expect(myReportUnresolvedTaxTagNames()).toEqual([]);
  });

  test('every aggregation term resolves to a report line', () => {
    expect(myReportAggregationLineCodes()).toHaveLength(16);
    expect(myReportLineCodes()).toHaveLength(43);
    expect(myReportUnresolvedLineCodes()).toEqual([]);
  });

  test('a tag-missing bundle is reported, not hidden', () => {
    expect(myReportUnresolvedTaxTagNames(MY_TAX_REPORTS, ['SST02_11A_C'])).toContain('SST02_11A_D');
  });
});

function expressionSequences(report: (typeof MY_TAX_REPORTS)[number]): number[] {
  return report.lines.flatMap((l) => l.expressions.map((e) => e.sequence));
}
