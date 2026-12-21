import { describe, expect, test } from 'bun:test';

import {
  BO_REPORT_COUNTS,
  BO_TAG_NAMES,
  BO_TAX_REPORT,
  computeBoReportLineLevel,
  type BoReportExpression,
} from '@odoo/addon-l10n-bo';

const expressions: readonly BoReportExpression[] = BO_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(BO_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): BoReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly BoReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('BO Form 200 v.5 report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 83 lines, 144 expressions', () => {
    expect(BO_REPORT_COUNTS).toEqual({
      columns: 2,
      lines: 83,
      expressions: 144,
      taxTagsExpressions: 20,
      aggregationExpressions: 106,
      externalExpressions: 18,
      otherEngineExpressions: 0,
      auditableFalse: 70,
      subformulas: 38,
      linesWithChildren: 13,
      rootLines: 4,
      linesWithExpressions: 70,
      referencedTags: 20,
      referencedLineCodes: 59,
    });
    expect(BO_TAX_REPORT.columns).toHaveLength(2);
    expect(BO_TAX_REPORT.lines).toHaveLength(83);
    expect(expressions).toHaveLength(144);
    expect(byEngine('tax_tags')).toHaveLength(20);
    expect(byEngine('aggregation')).toHaveLength(106);
    expect(byEngine('external')).toHaveLength(18);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(BO_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(83);
    expect(lineCodes.size).toBe(83);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(144);
    for (const line of BO_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      BO_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toHaveLength(13);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(BO_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of BO_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      BO_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual([
      'l10n_bo_tax_report_iva',
      'l10n_bo_tax_report_it',
      'l10n_bo_tax_report_whh_it',
      'l10n_bo_tax_report_whh_iue',
    ]);
    expect(BO_TAX_REPORT.sequence).toBe(10);
    expect(BO_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(BO_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      BO_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
  });

  test('hierarchy levels: the XML values and the Odoo compute', () => {
    expect(
      BO_TAX_REPORT.lines
        .filter((line) => line.hierarchyLevel !== null)
        .map((line) => [line.code, line.hierarchyLevel]),
    ).toEqual([
      ['l10n_bo_tax_report_iva', 0],
      ['l10n_bo_tax_report_it', 0],
      ['l10n_bo_tax_report_whh_it', 0],
      ['l10n_bo_tax_report_whh_it_13', 5],
      ['l10n_bo_tax_report_whh_iue', 0],
      ['l10n_bo_tax_report_whh_iue_13', 5],
      ['l10n_bo_tax_report_whh_iue_26', 5],
      ['l10n_bo_tax_report_whh_iue_1001', 5],
      ['l10n_bo_tax_report_whh_iue_1002', 5],
      ['l10n_bo_tax_report_whh_iue_909', 5],
    ]);
    expect(computeBoReportLineLevel(null)).toBe(1);
    expect(computeBoReportLineLevel(0)).toBe(3);
    expect(computeBoReportLineLevel(3)).toBe(5);
    expect(computeBoReportLineLevel(5)).toBe(7);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      BO_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    expect(parents.size).toBe(13);
    for (const line of BO_TAX_REPORT.lines) {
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
      BO_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(13);
    expect(
      BO_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(70);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('l10n_bo_tax_report_iva_13_balance').formula).toBe('-IVA 13');
    expect(expr('l10n_bo_tax_report_iva_39_balance').formula).toBe(
      '0.13 * (l10n_bo_tax_report_iva_13.balance + l10n_bo_tax_report_iva_16.balance + l10n_bo_tax_report_iva_17.balance + l10n_bo_tax_report_iva_18.balance)',
    );
    expect(expr('l10n_bo_tax_report_iva_1001_balance').formula).toBe(
      'l10n_bo_tax_report_iva_909.balance - l10n_bo_tax_report_iva_635.balance - l10n_bo_tax_report_iva_648.balance',
    );
    expect(expr('l10n_bo_tax_report_iva_635_balance').formula).toBe('sum');
  });

  test('subformulas and the auditable default are kept', () => {
    expect(expr('l10n_bo_tax_report_iva_1003_balance').subformula).toBe('ignore_zero_division');
    expect(expr('l10n_bo_tax_report_iva_693_balance').subformula).toBe('if_above(BOB(0))');
    expect(expr('l10n_bo_tax_report_iva_635_balance').subformula).toBe('editable;rounding=0');
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(38);
    expect(expressions.filter((expression) => !expression.auditable)).toHaveLength(70);
    expect(expr('l10n_bo_tax_report_iva_13_code').auditable).toBe(false);
    expect(expr('l10n_bo_tax_report_iva_13_balance').auditable).toBe(true);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(20);
    const bundleTags = new Set(BO_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag))).toEqual(['IVA 18']);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('l10n_bo_tax_report_iva_39_balance').references.lineCodes).toEqual([
      'l10n_bo_tax_report_iva_13',
      'l10n_bo_tax_report_iva_16',
      'l10n_bo_tax_report_iva_17',
      'l10n_bo_tax_report_iva_18',
    ]);
    // A pure code expression references no line.
    expect(expr('l10n_bo_tax_report_iva_39_code').references.lineCodes).toEqual([]);
    // The line xmlid and its code differ; the formula reads the code.
    expect(expr('l10n_bo_tax_report_iva_55_code').formula).toBe('55');
    expect(
      BO_TAX_REPORT.lines.find((line) => line.xmlid === 'l10n_bo_tax_report_iva_55')?.code,
    ).toBe('l10n_bo_tax_report_iva_debit_donations');
    expect(expr('l10n_bo_tax_report_iva_1002_balance').references.lineCodes).toEqual([
      'l10n_bo_tax_report_iva_39',
      'l10n_bo_tax_report_iva_debit_donations',
      'l10n_bo_tax_report_iva_19',
    ]);
  });

  test('external expressions are literal and read nothing', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
    expect(byEngine('external').every((expression) => expression.formula === 'sum')).toBe(true);
  });

  test('no formula reads account codes in this report', () => {
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('the header keeps the XML configuration', () => {
    expect(BO_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.bo',
      rootReportRef: 'account.generic_tax_report',
      availabilityCondition: 'country',
      allowForeignVat: true,
      sequence: 10,
    });
    expect(BO_TAX_REPORT.name.en_US).toBe('Tax Report');
    expect(BO_TAX_REPORT.name.es_419).toBe('Informe Fiscal');
  });
});
