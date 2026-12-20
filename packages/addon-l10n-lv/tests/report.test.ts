import { describe, expect, test } from 'bun:test';

import { LV_TAX_REPORT, type LvReportLine } from '@odoo/addon-l10n-lv';

const line = (code: string): LvReportLine => {
  const row = LV_TAX_REPORT.lines.find((candidate) => candidate.code === code);
  if (!row) throw new Error(`missing report line ${code}`);
  return row;
};

const expressions = LV_TAX_REPORT.lines.flatMap((row) => row.expressions);

describe('LV PVN VAT report structure (l10n_lv account_tax_report_data.xml)', () => {
  test('pins the report header', () => {
    expect(LV_TAX_REPORT.xmlid).toBe('l10n_lv_vat_main_tax_report');
    expect(LV_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', lv_LV: 'PVN Pārskats' });
    expect(LV_TAX_REPORT.countryRef).toBe('base.lv');
    expect(LV_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(LV_TAX_REPORT.allowForeignVat).toBe(true);
    expect(LV_TAX_REPORT.availabilityCondition).toBe('country');
    expect(LV_TAX_REPORT.sequence).toBe(0);
  });

  test('pins the two columns', () => {
    expect(LV_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'vat_report_column_code',
        sequence: 0,
        name: { en_US: 'Code', lv_LV: 'Kods' },
        expressionLabel: 'code',
        figureType: 'string',
      },
      {
        xmlid: 'vat_report_column_balance',
        sequence: 0,
        name: { en_US: 'Balance', lv_LV: 'Bilance' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
  });

  test('pins the record counts and engine mix', () => {
    expect(LV_TAX_REPORT.lines).toHaveLength(39);
    expect(expressions).toHaveLength(78);
    const engines: Record<string, number> = {};
    for (const expression of expressions) {
      engines[expression.engine] = (engines[expression.engine] ?? 0) + 1;
    }
    expect(engines).toEqual({ aggregation: 44, tax_tags: 32, external: 2 });
  });

  test('the XML root has no auto_sequence, so every sequence is 0', () => {
    expect(LV_TAX_REPORT.sequence).toBe(0);
    expect(LV_TAX_REPORT.columns.every((column) => column.sequence === 0)).toBe(true);
    expect(LV_TAX_REPORT.lines.every((row) => row.sequence === 0)).toBe(true);
  });

  test('hierarchy levels follow the parent chain', () => {
    expect(LV_TAX_REPORT.lines.filter((row) => row.parentXmlid === null)).toHaveLength(10);
    expect(line('LV_40').hierarchyLevel).toBe(1);
    expect(line('LV_41').hierarchyLevel).toBe(3);
    expect(line('LV_44').hierarchyLevel).toBe(5);
    expect(line('LV_41').parentXmlid).toBe('vat_report_line_40');
    expect(line('LV_44').parentXmlid).toBe('vat_report_line_43');
  });

  test('foldability follows children and engine', () => {
    // Has children: always unfolded even with an aggregation expression.
    expect(line('LV_40').foldability).toBe('always_unfolded');
    expect(line('LV_43').foldability).toBe('always_unfolded');
    // Every leaf carries the code aggregation expression (even a tax_tags
    // balance), so no leaf is folded open.
    expect(line('LV_41').foldability).toBe('never_unfolded');
    expect(line('LV_44').foldability).toBe('never_unfolded');
    expect(
      LV_TAX_REPORT.lines
        .filter((row) => row.foldability === 'always_unfolded')
        .map((row) => row.code),
    ).toEqual(['LV_40', 'LV_43', 'LV_5x', 'LV_60']);
  });

  test('pins the LV_S aggregation over the LV_5x line', () => {
    const balance = line('LV_S').expressions.find((expression) => expression.label === 'balance');
    expect(balance?.formula).toBe('LV_5x.balance + LV_57.balance');
    expect(balance?.references.lineCodes).toEqual(['LV_5x', 'LV_57']);
    expect(line('LV_5x').hierarchyLevel).toBe(1);
  });

  test('pins the 40/60 line formulas and their references', () => {
    const balance = line('LV_40').expressions.find((expression) => expression.label === 'balance');
    expect(balance?.formula).toBe(
      'LV_41.balance + LV_411.balance + LV_42.balance + LV_421.balance + LV_43.balance + LV_482.balance + LV_49.balance + LV_50.balance + LV_51.balance + LV_511.balance',
    );
    expect(balance?.references.lineCodes).toEqual([
      'LV_41',
      'LV_411',
      'LV_42',
      'LV_421',
      'LV_43',
      'LV_482',
      'LV_49',
      'LV_50',
      'LV_51',
      'LV_511',
    ]);
    const code = line('LV_40').expressions.find((expression) => expression.label === 'code');
    // A numeric-only aggregation has no line reference.
    expect(code?.references.lineCodes).toEqual([]);
  });

  test('tax tag references are normalized names', () => {
    const balance = line('LV_41').expressions.find((expression) => expression.label === 'balance');
    expect(balance?.formula).toBe('-41');
    expect(balance?.references.tags).toEqual(['41']);
    const euGoods = line('LV_45').expressions.filter(
      (expression) => expression.engine === 'tax_tags',
    );
    expect(euGoods.map((expression) => expression.references.tags)).toEqual([
      ['45'],
      ['45_G'],
      ['45_T'],
    ]);
    const distinct = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(distinct.size).toBe(32);
  });

  test('external expressions keep their subformula and date scope', () => {
    for (const code of ['LV_67', 'LV_57']) {
      const balance = line(code).expressions.find((expression) => expression.label === 'balance');
      expect(balance?.engine).toBe('external');
      expect(balance?.formula).toBe('most_recent');
      expect(balance?.subformula).toBe('editable;rounding=2');
      expect(balance?.dateScope).toBe('strict_range');
      expect(balance?.carryoverTarget).toBeNull();
    }
    const editable = line('LV_70').expressions.find((expression) => expression.label === 'balance');
    expect(editable?.subformula).toBe('if_above(EUR(0))');
  });

  test('line codes are unique and every aggregation reference names a line', () => {
    const codes = LV_TAX_REPORT.lines.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
    const known = new Set(codes);
    for (const expression of expressions) {
      for (const code of expression.references.lineCodes) expect(known.has(code)).toBe(true);
    }
  });
});
