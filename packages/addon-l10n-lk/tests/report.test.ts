import { describe, expect, test } from 'bun:test';

import {
  LK_VAT_REPORT,
  LK_WHT_REPORT,
  type LkReportExpression,
  type LkTaxReport,
} from '@odoo/addon-l10n-lk';

const expressionsOf = (report: LkTaxReport): readonly LkReportExpression[] =>
  report.lines.flatMap((line) => line.expressions);
const byXmlid = (report: LkTaxReport): Map<string, LkReportExpression> =>
  new Map(expressionsOf(report).map((expression) => [expression.xmlid, expression]));
const byEngine = (report: LkTaxReport, engine: string): readonly LkReportExpression[] =>
  expressionsOf(report).filter((expression) => expression.engine === engine);

describe('LK VAT-001 report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 6 columns, 57 lines, 146 expressions', () => {
    expect(LK_VAT_REPORT.xmlid).toBe('l10n_lk_vat001');
    expect(LK_VAT_REPORT.name.en_US).toBe('VAT Return Form VAT-001');
    expect(LK_VAT_REPORT.countryRef).toBe('base.lk');
    expect(LK_VAT_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(LK_VAT_REPORT.columns).toHaveLength(6);
    expect(LK_VAT_REPORT.lines).toHaveLength(57);
    expect(expressionsOf(LK_VAT_REPORT)).toHaveLength(146);
    expect(byEngine(LK_VAT_REPORT, 'text')).toHaveLength(67);
    expect(byEngine(LK_VAT_REPORT, 'tax_tags')).toHaveLength(31);
    expect(byEngine(LK_VAT_REPORT, 'aggregation')).toHaveLength(29);
    expect(byEngine(LK_VAT_REPORT, 'external')).toHaveLength(19);
  });

  test('reproduces the auto_sequence order (report 10, columns 10-60, lines from 70)', () => {
    expect(LK_VAT_REPORT.sequence).toBe(10);
    expect(LK_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([
      10, 20, 30, 40, 50, 60,
    ]);
    const sequences = LK_VAT_REPORT.lines.map((line) => line.sequence);
    expect(sequences).toEqual(sequences.map((_, index) => 70 + index * 10));
  });

  test('every line and expression is represented exactly once and the tree is complete', () => {
    expect(new Set(LK_VAT_REPORT.lines.map((line) => line.xmlid)).size).toBe(57);
    expect(new Set(LK_VAT_REPORT.lines.map((line) => line.code)).size).toBe(57);
    expect(new Set(expressionsOf(LK_VAT_REPORT).map((expression) => expression.xmlid)).size).toBe(
      146,
    );
    const lineXmlids = new Set(LK_VAT_REPORT.lines.map((line) => line.xmlid));
    for (const line of LK_VAT_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(LK_VAT_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(10);
  });

  test('foldability is explicit for R3 and computed otherwise', () => {
    expect(
      LK_VAT_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(27);
    expect(
      LK_VAT_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(29);
    expect(LK_VAT_REPORT.lines.filter((line) => line.foldability === 'foldable')).toHaveLength(1);
    expect(LK_VAT_REPORT.lines.find((line) => line.code === 'LK_VAT_001E_R3')?.foldability).toBe(
      'foldable',
    );
    const parents = new Set(
      LK_VAT_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of LK_VAT_REPORT.lines) {
      if (line.code === 'LK_VAT_001E_R3') continue;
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
  });

  test('formulas are verbatim, including sign and spacing', () => {
    const expressions = byXmlid(LK_VAT_REPORT);
    expect(expressions.get('l10n_lk_vat001_lk_vat_001e_tot_balance_c')?.formula).toBe(
      'LK_VAT_001E_A.balance_b + LK_VAT_001E_A1.balance_b + LK_VAT_001E_A2.balance_b + LK_VAT_001E_B.balance_b + LK_VAT_001E_C.balance_b',
    );
    expect(expressions.get('l10n_lk_vat001_lk_vat_001e_9_balance_c')?.formula).toBe(
      'LK_VAT_001E_TIT.balance_c - LK_VAT_001E_8.balance_c - LK_VAT_001E_8A.balance_c',
    );
    expect(expressions.get('l10n_lk_vat001_lk_vat_001e_a_balance_a')?.formula).toBe('-VAT_A');
    expect(expressions.get('l10n_lk_vat001_lk_vat_001e_f_balance_a')?.subformula).toBe(
      'editable;rounding=2',
    );
    expect(
      expressionsOf(LK_VAT_REPORT).filter((expression) => expression.subformula !== null),
    ).toHaveLength(30);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine(LK_VAT_REPORT, 'tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(
      expressionsOf(LK_VAT_REPORT).flatMap((expression) => expression.references.tags),
    );
    expect(tags.size).toBe(31);
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = new Set(LK_VAT_REPORT.lines.map((line) => line.code));
    for (const expression of byEngine(LK_VAT_REPORT, 'aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      expect(expression.references.tags).toEqual([]);
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
  });
});

describe('LK WHT-001 report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 4 columns, 21 lines, 76 expressions', () => {
    expect(LK_WHT_REPORT.xmlid).toBe('l10n_lk_wht001');
    expect(LK_WHT_REPORT.name.en_US).toBe('WHT/AIT Return Form WHT-001');
    expect(LK_WHT_REPORT.countryRef).toBe('base.lk');
    expect(LK_WHT_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(LK_WHT_REPORT.columns).toHaveLength(4);
    expect(LK_WHT_REPORT.lines).toHaveLength(21);
    expect(expressionsOf(LK_WHT_REPORT)).toHaveLength(76);
    expect(byEngine(LK_WHT_REPORT, 'tax_tags')).toHaveLength(51);
    expect(byEngine(LK_WHT_REPORT, 'aggregation')).toHaveLength(25);
  });

  test('reproduces the auto_sequence order (report 20, columns 10-40, lines from 50)', () => {
    expect(LK_WHT_REPORT.sequence).toBe(20);
    expect(LK_WHT_REPORT.columns.map((column) => column.sequence)).toEqual([10, 20, 30, 40]);
    const sequences = LK_WHT_REPORT.lines.map((line) => line.sequence);
    expect(sequences).toEqual(sequences.map((_, index) => 50 + index * 10));
  });

  test('has no external/text/subformula rows and pins foldability', () => {
    expect(byEngine(LK_WHT_REPORT, 'text')).toHaveLength(0);
    expect(byEngine(LK_WHT_REPORT, 'external')).toHaveLength(0);
    expect(
      expressionsOf(LK_WHT_REPORT).filter((expression) => expression.subformula !== null),
    ).toHaveLength(0);
    expect(
      LK_WHT_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(2);
    expect(
      LK_WHT_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(19);
    const tags = new Set(
      expressionsOf(LK_WHT_REPORT).flatMap((expression) => expression.references.tags),
    );
    expect(tags.size).toBe(51);
    const codes = new Set(LK_WHT_REPORT.lines.map((line) => line.code));
    for (const expression of byEngine(LK_WHT_REPORT, 'aggregation')) {
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
  });
});
