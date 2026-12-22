import { describe, expect, test } from 'bun:test';

import {
  OM_TAX_REPORT,
  omReportExpressionReferences,
  omReportLineViews,
  omReportTaxTagNames,
  omTaxTagNames,
  type OmReportExpression,
} from '@odoo/addon-l10n-om';

const expressions: readonly OmReportExpression[] = OM_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byEngine = (engine: string): readonly OmReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);
const views = omReportLineViews();
const lineCodes = new Set(OM_TAX_REPORT.lines.flatMap((line) => (line.code ? [line.code] : [])));

describe('Oman VAT Return report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 27 lines, 28 expressions', () => {
    expect(OM_TAX_REPORT.columns).toHaveLength(2);
    expect(OM_TAX_REPORT.lines).toHaveLength(27);
    expect(expressions).toHaveLength(28);
    expect(byEngine('tax_tags')).toHaveLength(14);
    expect(byEngine('aggregation')).toHaveLength(5);
    expect(byEngine('external')).toHaveLength(9);
    expect(byEngine('text')).toHaveLength(0);
    expect(byEngine('account_codes')).toHaveLength(0);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(OM_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of OM_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
      // _compute_hierarchy_level (account_report.py:467-475): the seven
      // sections keep the XML's explicit 0, their children compute to 0 + 3.
      expect(line.hierarchyLevel).toBe(line.parentXmlid === null ? 0 : 3);
    }
    expect(OM_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(7);
    expect(lineCodes.size).toBe(20);
    expect(OM_TAX_REPORT.sequence).toBe(10);
    expect(OM_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(OM_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      OM_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(28);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      OM_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of views) {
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
    expect(views.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(16);
    expect(views.filter((line) => line.foldability === 'never_unfolded')).toHaveLength(11);
    expect(views.filter((line) => line.foldability === 'foldable')).toHaveLength(0);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    const formula = (xmlid: string): string => {
      const found = expressions.find((expression) => expression.xmlid === xmlid);
      if (!found) throw new Error(`missing expression ${xmlid}`);
      return found.formula;
    };
    expect(formula('l10n_om_tax_report_supplies_taxed_5_percent_base')).toBe('-1a_B');
    expect(formula('l10n_om_tax_report_margin_scheme_tax')).toBe('om_1f.base * 0.05');
    expect(formula('l10n_om_tax_report_total_vat_calculated_expr')).toBe(
      'om_1a.tax + om_1f.tax + om_2a.tax + om_2b.tax + om_4a.tax',
    );
    expect(formula('l10n_om_tax_report_liability_total_net_tax')).toBe('om_7a.tax - om_7b.tax');
  });

  test('the nine editable subformulas are kept', () => {
    const withSubformula = expressions.filter((expression) => expression.subformula !== null);
    expect(withSubformula).toHaveLength(9);
    for (const expression of withSubformula) {
      expect(expression.subformula).toBe('editable;rounding=2');
      expect(expression.engine).toBe('external');
    }
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(omReportExpressionReferences(expression).tags).toEqual([
        expression.formula.replace(/^-+/, ''),
      ]);
    }
    expect(omReportExpressionReferences({ engine: 'tax_tags', formula: '--4a_T' }).tags).toEqual([
      '4a_T',
    ]);
    expect(omReportTaxTagNames()).toHaveLength(14);
    const bundleTags = new Set(omTaxTagNames());
    for (const tag of omReportTaxTagNames()) expect(bundleTags.has(tag)).toBe(true);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      const references = omReportExpressionReferences(expression);
      expect(references.lineCodes.length).toBeGreaterThan(0);
      for (const code of references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(references.tags).toEqual([]);
    }
    expect(
      omReportExpressionReferences({
        engine: 'aggregation',
        formula: 'om_1a.tax + om_1f.tax + om_2a.tax + om_2b.tax + om_4a.tax',
      }).lineCodes,
    ).toEqual(['om_1a', 'om_1f', 'om_2a', 'om_2b', 'om_4a']);
    expect(
      omReportExpressionReferences({ engine: 'aggregation', formula: 'om_7a.tax - om_7b.tax' })
        .lineCodes,
    ).toEqual(['om_7a', 'om_7b']);
  });

  test('external formulas read nothing', () => {
    for (const expression of byEngine('external')) {
      expect(omReportExpressionReferences(expression)).toEqual({
        tags: [],
        lineCodes: [],
        accountCodes: [],
      });
    }
  });

  test('the header keeps the XML configuration', () => {
    expect(OM_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_om_tax_report',
      countryRef: 'base.om',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(OM_TAX_REPORT.name).toEqual({
      en_US: 'VAT Return',
      ar: 'الاقرار الضريبي',
    });
    expect(OM_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual(['base', 'tax']);
    expect(OM_TAX_REPORT.columns.map((column) => column.figureType)).toEqual([
      'monetary',
      'monetary',
    ]);
  });
});
