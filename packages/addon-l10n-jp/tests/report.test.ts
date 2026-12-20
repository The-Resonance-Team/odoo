import { describe, expect, test } from 'bun:test';

import {
  JP_REPORT_COUNTS,
  JP_TAG_NAMES,
  JP_TAX_REPORTS,
  type JpReport,
  type JpReportExpression,
  type JpReportLine,
} from '@odoo/addon-l10n-jp';

const allLines: JpReportLine[] = JP_TAX_REPORTS.flatMap((r) => r.lines);
const allExpressions: JpReportExpression[] = allLines.flatMap((l) => l.expressions);

function report(xmlid: string): JpReport {
  const row = JP_TAX_REPORTS.find((r) => r.xmlid === xmlid);
  if (!row) throw new Error(`missing report ${xmlid}`);
  return row;
}

function line(xmlid: string): JpReportLine {
  const row = allLines.find((l) => l.xmlid === xmlid);
  if (!row) throw new Error(`missing line ${xmlid}`);
  return row;
}

function expression(xmlid: string): JpReportExpression {
  const row = allExpressions.find((e) => e.xmlid === xmlid);
  if (!row) throw new Error(`missing expression ${xmlid}`);
  return row;
}

describe('JP report structure counts', () => {
  test('pins the generated counts', () => {
    expect(JP_REPORT_COUNTS).toEqual({
      reports: 12,
      columns: 29,
      lines: 372,
      expressions: 1069,
      taxTagExpressions: 120,
      aggregationExpressions: 889,
      externalExpressions: 60,
    });
    expect(JP_TAX_REPORTS.reduce((n, r) => n + r.lines.length, 0)).toBe(372);
    expect(JP_TAX_REPORTS.reduce((n, r) => n + r.columns.length, 0)).toBe(29);
  });

  test('every report and line xmlid is unique', () => {
    expect(new Set(JP_TAX_REPORTS.map((r) => r.xmlid)).size).toBe(12);
    expect(new Set(allLines.map((l) => l.xmlid)).size).toBe(372);
    expect(new Set(allExpressions.map((e) => e.xmlid)).size).toBe(1069);
  });
});

describe('JP report headers', () => {
  test('the JCT return reports are JP sections of the generic tax report', () => {
    const accumulation = report('l10n_jp_jct_return_accumulation');
    expect(accumulation.name).toEqual({
      en_US: 'JCT Return (Sales Accumulation)',
      ja_JP: '消費税申告 (売上積上げ計算)',
    });
    expect(accumulation.countryRef).toBe('base.jp');
    expect(accumulation.rootReportRef).toBe('account.generic_tax_report');
    expect(accumulation.useSections).toBe(true);
    expect(accumulation.sectionReportXmlids).toHaveLength(5);
    expect(accumulation.sectionReportXmlids[0]).toBe('l10n_jp.l10n_jp_form_accumulation');
    expect(accumulation.columns).toEqual([
      {
        xmlid: 'l10n_jp_jct_return_accumulation_col_balance',
        name: { en_US: 'Amount', ja_JP: '金額' },
        expressionLabel: 'balance',
        sequence: null,
      },
    ]);
    expect(accumulation.lines).toEqual([]);
  });

  test('every section ref resolves to a report in the bundle', () => {
    const known = new Set(JP_TAX_REPORTS.map((r) => `l10n_jp.${r.xmlid}`));
    const sections = JP_TAX_REPORTS.flatMap((r) => r.sectionReportXmlids);
    expect(sections).toHaveLength(10);
    expect(sections.every((s) => known.has(s))).toBe(true);
  });

  test('active_fallback is false only where the XML sets it', () => {
    expect(report('l10n_jp_schedule_4_3_accumulation').activeFallback).toBe(false);
    expect(report('l10n_jp_schedule_5_3_deduction').activeFallback).toBe(false);
    expect(report('l10n_jp_form_accumulation').activeFallback).toBeNull();
    expect(report('l10n_jp_form_accumulation').sequence).toBeNull();
  });
});

describe('JP report lines', () => {
  test('a nested line keeps its parent line, sequence and hierarchy level', () => {
    const row = line('l10n_jp_form_accumulation_acc_f3_1_1');
    expect(row.code).toBe('ACC_F3_1_1');
    expect(row.parentXmlid).toBe('l10n_jp_form_accumulation_acc_f3_1_cta');
    expect(row.sequence).toBe(5);
    expect(row.hierarchyLevel).toBe(1);
    expect(row.foldability).toBe('never_unfolded');
    expect(row.name).toEqual({ en_US: '1. Tax base', ja_JP: '① 課税標準額' });
  });

  test('a root line has no parent line', () => {
    expect(line('l10n_jp_form_accumulation_acc_f3_1').parentXmlid).toBeNull();
  });

  test('foldability follows _compute_foldability', () => {
    expect(line('l10n_jp_form_accumulation_acc_f3_1_cta').foldability).toBe('always_unfolded');
    expect(line('l10n_jp_schedule_2_3_accumulation_acc_s2_3_2').foldability).toBe(
      'always_unfolded',
    );
    for (const row of allLines) {
      const hasChild = allLines.some((l) => l.parentXmlid === row.xmlid);
      const engines = row.expressions.map((e) => e.engine);
      const expected = hasChild
        ? 'always_unfolded'
        : engines.some((e) => e === 'aggregation' || e === 'external')
          ? 'never_unfolded'
          : 'always_unfolded';
      expect(row.foldability).toBe(expected);
    }
  });
});

describe('JP report expression references', () => {
  test('an aggregation formula records its line terms', () => {
    expect(expression('l10n_jp_form_accumulation_acc_f3_1_1_balance')).toEqual({
      xmlid: 'l10n_jp_form_accumulation_acc_f3_1_1_balance',
      label: 'balance',
      engine: 'aggregation',
      formula: 'ACC_F3_2_1.balance',
      subformula: null,
      references: {
        tags: [],
        aggregationTerms: [{ lineCode: 'ACC_F3_2_1', expressionLabels: ['balance'] }],
      },
    });
  });

  test('a tax_tags formula is a tag name with the sign stripped', () => {
    const row = expression('l10n_jp_form_accumulation_acc_f3_1_15s_sub_balance');
    expect(row.engine).toBe('tax_tags');
    expect(row.formula).toBe('-F3_1_15S');
    expect(row.references).toEqual({ tags: ['F3_1_15S'], aggregationTerms: [] });
    for (const expr of allExpressions.filter((e) => e.engine === 'tax_tags')) {
      expect(expr.references.tags).toHaveLength(1);
      expect(expr.references.tags[0]).toBe(expr.formula.replace(/^-+/, ''));
    }
  });

  test('an if_other_expr subformula contributes its line term', () => {
    const row = expression('l10n_jp_form_accumulation_acc_f3_1_3_sub_balance_1_3');
    expect(row.subformula).toBe('if_other_expr_below(ACC_F3_1.using_simplified_method, JPY(1))');
    expect(row.references.aggregationTerms).toEqual([
      { lineCode: 'ACC_F3_1', expressionLabels: ['using_simplified_method'] },
      { lineCode: 'ACC_F3_1_3', expressionLabels: ['raw_sub_balance_1_3'] },
    ]);
  });

  test('external formulas read nothing', () => {
    const external = allExpressions.filter((e) => e.engine === 'external');
    expect(external).toHaveLength(60);
    for (const expr of external) {
      expect(expr.references).toEqual({ tags: [], aggregationTerms: [] });
    }
  });

  test('every referenced line code and expression label exists', () => {
    const byCode = new Map(allLines.map((l) => [l.code, l]));
    for (const term of allExpressions.flatMap((e) => e.references.aggregationTerms)) {
      const target = byCode.get(term.lineCode);
      expect(target).toBeDefined();
      const labels = new Set(target?.expressions.map((e) => e.label));
      for (const label of term.expressionLabels) expect(labels.has(label)).toBe(true);
    }
  });

  test('every report tag is a tax tag name of the tax bundle', () => {
    const known = new Set(JP_TAG_NAMES);
    const tags = allExpressions.flatMap((e) => e.references.tags);
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) expect(known.has(tag)).toBe(true);
  });
});
