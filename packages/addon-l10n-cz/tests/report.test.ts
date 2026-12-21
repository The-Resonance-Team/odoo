import { describe, expect, test } from 'bun:test';

import {
  CZ_TAX_REPORT,
  missingReportTags,
  reportExpression,
  reportLineByCode,
  reportTagReferences,
  unresolvedAggregationTargets,
  type CzReportExpression,
} from '@odoo/addon-l10n-cz';

// Values transcribed from odoo-old/addons/l10n_cz/data/tax_report.xml
// (Odoo 20 @ 67611077d3ee).
const expressions: readonly CzReportExpression[] = CZ_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byEngine = (engine: string): readonly CzReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('CZ VAT Return structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 6 columns, 66 lines, 91 expressions', () => {
    expect(CZ_TAX_REPORT.columns).toHaveLength(6);
    expect(CZ_TAX_REPORT.lines).toHaveLength(66);
    expect(expressions).toHaveLength(91);
    expect(byEngine('tax_tags')).toHaveLength(50);
    expect(byEngine('aggregation')).toHaveLength(27);
    expect(byEngine('external')).toHaveLength(14);
    expect(byEngine('text')).toHaveLength(0);
  });

  test('the header keeps the XML configuration and the model defaults', () => {
    expect(CZ_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_cz_vat_declaration',
      countryRef: 'base.cz',
      rootReportRef: 'account.generic_tax_report',
      sequence: null,
      searchBar: false,
      loadMoreLimit: 500,
      defaultOpeningDateFilter: 'previous_month',
      availabilityCondition: 'country',
      filterHierarchy: 'optional',
      filterDateRange: true,
      filterUnfoldAll: false,
      filterGrowthComparison: true,
      filterPeriodComparison: true,
      filterJournals: false,
      filterPartner: false,
      filterShowDraft: true,
      filterUnreconciled: false,
      filterMultiCompany: 'selector',
    });
    expect(CZ_TAX_REPORT.name).toEqual({ en_US: 'VAT Return', cs_CZ: 'Přiznání k DPH' });
  });

  test('columns keep their labels and figure types', () => {
    expect(CZ_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'tax_base',
      'output_tax',
      'value',
      'in_full_amount',
      'reduced_claim',
      'coefficient',
    ]);
    expect(CZ_TAX_REPORT.columns.map((column) => column.figureType)).toEqual([
      'monetary',
      'monetary',
      'monetary',
      'monetary',
      'monetary',
      'percentage',
    ]);
  });

  test('no sequence is assigned without auto_sequence on the root', () => {
    // odoo/tools/convert.py:628,661-665.
    expect(CZ_TAX_REPORT.sequence).toBeNull();
    for (const column of CZ_TAX_REPORT.columns) expect(column.sequence).toBeNull();
    for (const line of CZ_TAX_REPORT.lines) expect(line.sequence).toBeNull();
  });

  test('the line tree is complete and hierarchy levels follow the compute', () => {
    const xmlids = new Set(CZ_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CZ_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(CZ_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(6);
    const byXmlid = new Map(CZ_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
    // Explicit XML levels on the six section lines.
    for (const root of CZ_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)) {
      expect(root.hierarchyLevel).toBe(0);
    }
    // account_report.py:466-475: parent level 0 => +3, otherwise +2.
    expect(byXmlid.get('l10n_cz_vat_declaration_line_2')?.hierarchyLevel).toBe(3);
    expect(byXmlid.get('l10n_cz_vat_declaration_line_3')?.hierarchyLevel).toBe(5);
    expect(byXmlid.get('l10n_cz_vat_declaration_line_62')?.hierarchyLevel).toBe(3);
    expect(CZ_TAX_REPORT.lines.filter((line) => line.code === '')).toHaveLength(19);
    expect(new Set(CZ_TAX_REPORT.lines.map((line) => line.code).filter(Boolean)).size).toBe(47);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CZ_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(66);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(91);
    for (const line of CZ_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    // account_report.py:490-502, no groupby in this report.
    const parents = new Set(
      CZ_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of CZ_TAX_REPORT.lines) {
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
      CZ_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(35);
    expect(
      CZ_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(31);
  });

  test('formulas are verbatim, including line breaks and spacing', () => {
    expect(reportExpression('R1', 'tax_base')?.formula).toBe('-VAT 1 Base');
    expect(reportExpression('R1', 'output_tax')?.formula).toBe('R1.raw_output_tax');
    const r62 = reportExpression('R62', 'value');
    expect(r62?.formula.startsWith('R1.output_tax')).toBe(true);
    expect(r62?.formula).toContain('\n                                    R10.output_tax');
    expect(r62?.formula.endsWith('- R61.value')).toBe(true);
    expect(reportExpression('R64', 'value')?.subformula).toBe('if_above(CUR(0))');
  });

  test('subformulas are kept', () => {
    const subformulas = expressions.map((expression) => expression.subformula);
    expect(subformulas.filter((value) => value === 'round(0, UP)')).toHaveLength(17);
    expect(subformulas.filter((value) => value === 'editable;rounding=2')).toHaveLength(14);
    expect(subformulas.filter((value) => value === 'if_above(CUR(0))')).toHaveLength(2);
  });

  test('every expression defaults to the strict date scope', () => {
    for (const expression of expressions) expect(expression.dateScope).toBe('strict_range');
    for (const expression of expressions) expect(expression.carryoverTarget).toBeNull();
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(reportTagReferences()).toHaveLength(50);
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = new Set(CZ_TAX_REPORT.lines.map((line) => line.code));
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(reportExpression('R62', 'value')?.references.lineCodes).toEqual([
      'R1',
      'R2',
      'R3',
      'R4',
      'R5',
      'R6',
      'R7',
      'R8',
      'R9',
      'R10',
      'R11',
      'R12',
      'R13',
      'R61',
    ]);
  });

  test('no formula reads account codes in this report', () => {
    expect(byEngine('account_codes')).toHaveLength(0);
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('report tags missing from the chart are the tags Odoo creates from the report', () => {
    expect(missingReportTags()).toEqual([
      'VAT 23',
      'VAT 24',
      'VAT 30',
      'VAT 31',
      'VAT 33',
      'VAT 34',
      'VAT 47 Base',
      'VAT 47 Total',
      'VAT 50',
      'VAT 51 with deduction',
      'VAT 51 without deduction',
      'VAT 61',
    ]);
    expect(unresolvedAggregationTargets()).toEqual([]);
  });

  test('line and expression lookups', () => {
    expect(reportLineByCode('R62')?.xmlid).toBe('l10n_cz_vat_declaration_line_62');
    expect(reportLineByCode('NOPE')).toBeNull();
    expect(reportExpression('R62', 'NOPE')).toBeNull();
  });
});
