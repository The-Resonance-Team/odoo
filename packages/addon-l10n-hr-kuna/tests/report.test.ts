import { describe, expect, test } from 'bun:test';

import { KUNA_TAG_NAMES, KUNA_TAX_REPORT } from '@odoo/addon-l10n-hr-kuna';

const expressions = KUNA_TAX_REPORT.lines.flatMap((line) => line.expressions);

describe('KUNA_TAX_REPORT (account_tax_report_data.xml)', () => {
  test('one report, one column, 81 lines and 81 expressions', () => {
    expect(KUNA_TAX_REPORT.xmlid).toBe('tax_report');
    expect(KUNA_TAX_REPORT.columns).toHaveLength(1);
    expect(KUNA_TAX_REPORT.lines).toHaveLength(81);
    expect(expressions).toHaveLength(81);
    expect(expressions.filter((expression) => expression.engine === 'tax_tags')).toHaveLength(32);
    expect(expressions.filter((expression) => expression.engine === 'external')).toHaveLength(26);
    expect(expressions.filter((expression) => expression.engine === 'aggregation')).toHaveLength(
      23,
    );
    expect(expressions.filter((expression) => expression.xmlid === null)).toHaveLength(23);
  });

  test('the report header keeps its Odoo references and defaults', () => {
    expect(KUNA_TAX_REPORT.name.en_US).toBe('Tax Report');
    expect(KUNA_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(KUNA_TAX_REPORT.countryRef).toBe('base.hr');
    expect(KUNA_TAX_REPORT.allowForeignVat).toBe(true);
    expect(KUNA_TAX_REPORT.availabilityCondition).toBe('country');
    expect(KUNA_TAX_REPORT.sequence).toBe(10);
    expect(KUNA_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'tax_report_balance',
      sequence: 20,
      name: { en_US: 'Balance' },
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
  });

  test('sequences reproduce the XML-loader auto_sequence counter', () => {
    expect(KUNA_TAX_REPORT.sequence).toBe(10);
    expect(KUNA_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(KUNA_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 81 }, (_, index) => 30 + index * 10),
    );
  });

  test('hierarchy levels are explicit or computed from the parent', () => {
    expect(
      [...new Set(KUNA_TAX_REPORT.lines.map((line) => line.hierarchyLevel))].sort((a, b) => a - b),
    ).toEqual([0, 3, 5, 7, 9, 11, 13]);
    const roots = KUNA_TAX_REPORT.lines.filter((line) => line.parentXmlid === null);
    expect(roots).toHaveLength(2);
    expect(roots.every((line) => line.hierarchyLevel === 0)).toBe(true);
    const firstChild = KUNA_TAX_REPORT.lines.find((line) => line.parentXmlid === roots[0]?.xmlid);
    expect(firstChild?.hierarchyLevel).toBe(3);
  });

  test('foldability follows _compute_foldability with no groupby', () => {
    expect(
      KUNA_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(26);
    expect(
      KUNA_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(55);
    expect(KUNA_TAX_REPORT.lines.some((line) => line.foldability === 'foldable')).toBe(false);
  });

  test('a tax_tags expression keeps the whole tag name, spaces included', () => {
    const line = KUNA_TAX_REPORT.lines.find(
      (candidate) => candidate.xmlid === 'account_tax_report_line_koje',
    );
    const expression = line?.expressions[0];
    expect(expression?.engine).toBe('tax_tags');
    expect(expression?.formula).toBe('-I.1. Koje ne podliježu oporezivanju');
    expect(expression?.references.tags).toEqual(['I.1. Koje ne podliježu oporezivanju']);
  });

  test('an aggregation_formula shortcut becomes a null-xmlid balance expression', () => {
    const line = KUNA_TAX_REPORT.lines.find(
      (candidate) => candidate.xmlid === 'account_tax_report_line_ostali_porezi',
    );
    expect(line?.expressions).toHaveLength(1);
    expect(line?.expressions[0]).toEqual({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula: 'POREZ_NA_POTROSNJU.balance',
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: { tags: [], lineCodes: ['POREZ_NA_POTROSNJU'], accountCodes: [] },
    });
  });

  test('an external expression keeps its verbatim formula and subformula', () => {
    const expression = expressions.find(
      (candidate) => candidate.xmlid === 'account_tax_report_line_porez_formula',
    );
    expect(expression).toBeDefined();
    expect(expression?.engine).toBe('external');
    expect(expression?.formula).toBe('sum');
    expect(expression?.subformula).toBe('editable;rounding=2');
  });

  test('every aggregation reference names a report line code', () => {
    const lineCodes = new Set(KUNA_TAX_REPORT.lines.map((line) => line.code).filter(Boolean));
    const referenced = new Set(
      expressions.flatMap((expression) => expression.references.lineCodes),
    );
    expect(referenced.size).toBe(62);
    for (const code of referenced) expect(lineCodes.has(code)).toBe(true);
  });

  test('tax tags referenced by the report but absent from the tax bundle are pinned', () => {
    const reportTags = new Set(expressions.flatMap((expression) => expression.references.tags));
    const bundleTags = new Set(KUNA_TAG_NAMES);
    expect(reportTags.size).toBe(32);
    expect([...reportTags].filter((tag) => !bundleTags.has(tag))).toEqual([
      'III.2. Pretporez 22% i23%',
      'III.6. Plaćeni PP na ino usluge 22% i 23%',
    ]);
  });
});
