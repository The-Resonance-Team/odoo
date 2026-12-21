import { describe, expect, test } from 'bun:test';

import {
  NG_TAX_REPORTS,
  NG_VAT_REPORT,
  NG_WITHHOLDING_VAT_REPORT,
  ngReportExpressions,
  type NgReportExpression,
} from '@odoo/addon-l10n-ng';

const expressions = ngReportExpressions(NG_VAT_REPORT);
const byEngine = (engine: string): readonly NgReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);
const lineCodes = new Set(NG_VAT_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(
  expressions
    .filter((expression) => expression.xmlid !== null)
    .map((expression) => [expression.xmlid as string, expression]),
);
const expr = (xmlid: string): NgReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};

describe('NG VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 27 lines, 28 expressions', () => {
    expect(NG_TAX_REPORTS).toHaveLength(2);
    expect(NG_VAT_REPORT.columns).toHaveLength(1);
    expect(NG_VAT_REPORT.lines).toHaveLength(27);
    expect(expressions).toHaveLength(28);
    expect(byEngine('tax_tags')).toHaveLength(13);
    expect(byEngine('aggregation')).toHaveLength(12);
    expect(byEngine('external')).toHaveLength(3);
    expect(expressions.filter((expression) => expression.origin === 'xml')).toHaveLength(20);
    expect(expressions.filter((expression) => expression.origin === 'shortcut')).toHaveLength(8);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(NG_VAT_REPORT.lines.map((line) => line.xmlid)).size).toBe(27);
    expect(new Set(NG_VAT_REPORT.lines.map((line) => line.code)).size).toBe(27);
    const xmlids = expressions.flatMap((expression) =>
      expression.xmlid ? [expression.xmlid] : [],
    );
    expect(new Set(xmlids).size).toBe(20);
    for (const line of NG_VAT_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('no auto_sequence in the XML: every sequence is the Integer default 0', () => {
    expect(NG_VAT_REPORT.sequence).toBe(0);
    expect(NG_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([0]);
    expect(NG_VAT_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
    expect(expressions.every((expression) => expression.label !== '')).toBe(true);
    expect(NG_VAT_REPORT.columns[0]?.figureType).toBe('monetary');
  });

  test('hierarchy levels: explicit XML values, else _compute_hierarchy_level', () => {
    const level = (code: string): number | undefined =>
      NG_VAT_REPORT.lines.find((line) => line.code === code)?.hierarchyLevel;
    expect(level('L10N_NG_A')).toBe(0);
    expect(level('L10N_NG_B')).toBe(0);
    expect(level('L10N_NG_C')).toBe(0);
    // No explicit value: parent level 0 gives +3.
    expect(level('L10N_NG_A5')).toBe(3);
    expect(level('L10N_NG_C100')).toBe(3);
    // Explicit 1 in the XML.
    expect(level('L10N_NG_B40')).toBe(1);
    expect(level('L10N_NG_C120')).toBe(1);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      NG_VAT_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of NG_VAT_REPORT.lines) {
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
      NG_VAT_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(14);
    expect(
      NG_VAT_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(13);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('l10n_ng_tr_b_45_tag').formula).toBe('L10N_NG_B45._tax_tags - L10N_NG_B35.balance');
    expect(expr('l10n_ng_tr_b_45_tax_tag').formula).toBe('-45');
    expect(expr('l10n_ng_tr_c_100_balance').formula).toBe(
      'L10N_NG_C100.tag + L10N_NG_C100._applied_carryover_balance',
    );
    expect(expr('tax_report_c_115_carryover').formula).toBe('L10N_NG_C115.balance');
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('l10n_ng_tr_c_100_balance_carryover').dateScope).toBe('previous_return_period');
    expect(expr('l10n_ng_tr_c_105_balance').subformula).toBe('if_below(NGN(0))');
    expect(expr('l10n_ng_tr_c_120_balance').subformula).toBe('if_above(NGN(0))');
    expect(expr('tax_report_c_115_carryover').carryoverTarget).toBe(
      'L10N_NG_C100._applied_carryover_balance',
    );
    // subformula eval="False" is an empty Char, not the text "False".
    expect(expr('tax_report_c_115_carryover').subformula).toBeNull();
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(13);
    expect([...tags].filter((tag) => !['15', '100'].includes(tag)).length).toBe(11);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    const b45 = byEngine('aggregation').find(
      (expression) => expression.formula === 'L10N_NG_B45._tax_tags - L10N_NG_B35.balance',
    );
    expect(b45?.references.lineCodes).toEqual(['L10N_NG_B45', 'L10N_NG_B35']);
  });

  test('shortcut expressions reproduce _create_report_expression', () => {
    const a5 = NG_VAT_REPORT.lines.find((line) => line.code === 'L10N_NG_A5')?.expressions[0];
    expect(a5).toMatchObject({
      xmlid: null,
      label: 'balance',
      engine: 'external',
      formula: 'most_recent',
      subformula: 'editable',
      figureType: 'integer',
      origin: 'shortcut',
    });
    const c110 = NG_VAT_REPORT.lines.find((line) => line.code === 'L10N_NG_C110')?.expressions[0];
    expect(c110).toMatchObject({
      engine: 'external',
      formula: 'sum',
      subformula: 'editable',
      figureType: 'monetary',
    });
    const a10 = NG_VAT_REPORT.lines.find((line) => line.code === 'L10N_NG_A10')?.expressions[0];
    expect(a10).toMatchObject({
      engine: 'aggregation',
      formula: 'L10N_NG_B20.balance',
      subformula: null,
      figureType: null,
    });
  });

  test('the header keeps the XML configuration', () => {
    expect(NG_VAT_REPORT).toMatchObject({
      xmlid: 'l10n_ng_tax_report',
      countryRef: 'base.ng',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(NG_VAT_REPORT.name.en_US).toBe('VAT Report');
  });
});

describe('NG withholding VAT report structure', () => {
  test('two tax_tags lines, both reading tag 10', () => {
    expect(NG_WITHHOLDING_VAT_REPORT.xmlid).toBe('l10n_ng_wh_vat_report');
    expect(NG_WITHHOLDING_VAT_REPORT.columns).toHaveLength(1);
    expect(NG_WITHHOLDING_VAT_REPORT.lines).toHaveLength(2);
    const whExpressions = ngReportExpressions(NG_WITHHOLDING_VAT_REPORT);
    expect(whExpressions).toHaveLength(2);
    for (const expression of whExpressions) {
      expect(expression.engine).toBe('tax_tags');
      expect(expression.formula).toBe('-10');
      expect(expression.references.tags).toEqual(['10']);
    }
    expect(NG_WITHHOLDING_VAT_REPORT.lines.map((line) => line.code)).toEqual([
      'L10N_NG_WHVAT_10',
      'L10N_NG_WHVAT_20',
    ]);
    expect(NG_WITHHOLDING_VAT_REPORT.name.en_US).toBe('WH VAT Returns (form 006)');
  });
});
