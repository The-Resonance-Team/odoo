import { describe, expect, test } from 'bun:test';

import { VN_TAG_NAMES, VN_TAX_REPORT, type VnReportExpression } from '@odoo/addon-l10n-vn';

const expressions: readonly VnReportExpression[] = VN_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(VN_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): VnReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly VnReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('VN Form 01/GTGT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 4 columns, 27 lines, 82 expressions', () => {
    expect(VN_TAX_REPORT.columns).toHaveLength(4);
    expect(VN_TAX_REPORT.lines).toHaveLength(27);
    expect(expressions).toHaveLength(82);
    expect(byEngine('text')).toHaveLength(28);
    expect(byEngine('tax_tags')).toHaveLength(29);
    expect(byEngine('aggregation')).toHaveLength(19);
    expect(byEngine('external')).toHaveLength(6);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(VN_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(27);
    expect(new Set(VN_TAX_REPORT.lines.map((line) => line.code)).size).toBe(27);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(82);
    for (const line of VN_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      VN_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual(['C', 'C_I', 'C_II', 'C_IV', 'C_VI']);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(VN_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of VN_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(VN_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    expect(VN_TAX_REPORT.sequence).toBe(10);
    expect(VN_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30, 40, 50]);
    expect(VN_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      VN_TAX_REPORT.lines.map((_, index) => 60 + index * 10),
    );
    expect(VN_TAX_REPORT.lines.find((line) => line.code === '23a24a')?.hierarchyLevel).toBe(5);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      VN_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of VN_TAX_REPORT.lines) {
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
      VN_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(13);
    expect(
      VN_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(14);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('form_01_gtgt_report_C_I_1_amount_untaxed').formula).toBe(
      '2324.amount_untaxed_0 + 2324.amount_untaxed_5 + 2324.amount_untaxed_8 + 2324.amount_untaxed_10 + 2324.amount_untaxed_exempt + 2324.amount_untaxed_import_exempt + 23a24a.amount_untaxed',
    );
    expect(expr('form_01_gtgt_report_C_II_1_amount_untaxed').formula).toBe('-BH_NET_MT');
    expect(expr('form_01_gtgt_report_C_VI_4_balance').formula).toBe('- 41.balance_sub');
    expect(expr('form_01_gtgt_report_B_balance').formula).toBe('22._applied_carryover_balance');
    expect(expr('form_01_gtgt_report_A_code_1').formula).toBe('[21]');
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('form_01_gtgt_report_B_applied_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('form_01_gtgt_report_C_VI_1_balance').subformula).toBe('if_above(CUR(0))');
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(7);
    expect(expr('form_01_gtgt_report_C_VI_4-2_carryover_balance').carryoverTarget).toBe(
      '22._applied_carryover_balance',
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(29);
    const bundleTags = new Set(VN_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'MHND_VAT_0',
      'MHNK_VAT_0',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('form_01_gtgt_report_C_VI_4-2_carryover_balance').references.lineCodes).toEqual([
      '43',
    ]);
    expect(expr('form_01_gtgt_report_C_I_1_balance').references.lineCodes).toEqual([
      '2324',
      '23a24a',
    ]);
    expect(expr('form_01_gtgt_report_C_VI_1_balance').references.lineCodes).toEqual([
      '36',
      '22',
      '37',
      '38',
      '39a',
    ]);
  });

  test('no formula reads account codes in this report', () => {
    expect(byEngine('account_codes')).toHaveLength(0);
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('the header keeps the XML configuration', () => {
    expect(VN_TAX_REPORT).toMatchObject({
      xmlid: 'form_01_gtgt_report',
      countryRef: 'base.vn',
      rootReportRef: 'account.generic_tax_report',
      searchBar: false,
      loadMoreLimit: 80,
      defaultOpeningDateFilter: 'this_month',
      filterDateRange: true,
      filterUnfoldAll: false,
      filterGrowthComparison: false,
      filterPeriodComparison: false,
      filterJournals: false,
      filterPartner: false,
      filterShowDraft: true,
      filterUnreconciled: true,
      filterMultiCompany: 'selector',
    });
    expect(VN_TAX_REPORT.name.en_US).toBe('Form 01/GTGT');
    expect(VN_TAX_REPORT.name.vi_VN).toBe('Tờ khai thuế GTGT khấu trừ 01/GTGT');
  });
});
