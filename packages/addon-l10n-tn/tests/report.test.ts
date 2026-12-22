import { describe, expect, test } from 'bun:test';

import { TN_TAG_NAMES, TN_TAX_REPORT, type TnReportExpression } from '@odoo/addon-l10n-tn';

const expressions: readonly TnReportExpression[] = TN_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(
  TN_TAX_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): TnReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly TnReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('TN Tax Report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 3 columns, 30 lines, 39 expressions', () => {
    expect(TN_TAX_REPORT.columns).toHaveLength(3);
    expect(TN_TAX_REPORT.lines).toHaveLength(30);
    expect(expressions).toHaveLength(39);
    expect(byEngine('tax_tags')).toHaveLength(22);
    expect(byEngine('external')).toHaveLength(9);
    expect(byEngine('aggregation')).toHaveLength(8);
    expect(TN_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'base_amount',
      'vat_due',
      'deductible_vat',
    ]);
    expect(
      TN_TAX_REPORT.columns.every(
        (column) => column.figureType === 'monetary' && column.sequence === 0,
      ),
    ).toBe(true);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(TN_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(30);
    expect(lineCodes.size).toBe(22);
    expect(TN_TAX_REPORT.lines.filter((line) => line.code === null)).toHaveLength(8);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(39);
    for (const line of TN_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the line tree is complete and the root has no auto_sequence', () => {
    const lineXmlids = new Set(TN_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of TN_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(TN_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(1);
    expect(TN_TAX_REPORT.sequence).toBe(0);
    expect(TN_TAX_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
  });

  test('hierarchy levels mix the XML values and the parent compute', () => {
    const level = (xmlid: string): number =>
      TN_TAX_REPORT.lines.find((line) => line.xmlid === xmlid)!.hierarchyLevel;
    expect(level('l10n_tn_tr_VAT')).toBe(0);
    expect(level('l10n_tn_tr_VAT_sale')).toBe(1);
    expect(level('l10n_tn_tr_VAT_sale_7')).toBe(3);
    expect(level('l10n_tn_tr_VAT_purchase_equipment')).toBe(3);
    expect(level('l10n_tn_tr_VAT_purchase_local_equipment')).toBe(5);
    expect(level('l10n_tn_tr_VAT_total')).toBe(1);
    expect(level('l10n_tn_tr_VAT_conclusion_difference')).toBe(3);
    expect([...new Set(TN_TAX_REPORT.lines.map((line) => line.hierarchyLevel))].sort()).toEqual([
      0, 1, 3, 5,
    ]);
    for (const line of TN_TAX_REPORT.lines) {
      if (line.parentXmlid === null) continue;
      const parent = TN_TAX_REPORT.lines.find((row) => row.xmlid === line.parentXmlid)!;
      expect(line.hierarchyLevel).toBeGreaterThan(parent.hierarchyLevel);
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      TN_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of TN_TAX_REPORT.lines) {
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
      TN_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(19);
    expect(
      TN_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(11);
  });

  test('formulas are verbatim, including sign, newlines and spacing', () => {
    expect(expr('l10n_tn_tr_VAT_sale_7_vat_due_tag').formula).toBe('-sale_7_vat_due_tag');
    expect(expr('l10n_tn_tr_VAT_purchase_thousand_deductible_vat_tag').formula).toBe(
      '0.25 * l10n_tn_purchase_vat_thousand.base_amount',
    );
    expect(expr('l10n_tn_tr_VAT_purchase_foreign_institution_deductible_vat_tag').formula).toBe(
      'l10n_tn_purchase_vat_foreign_institution.base_amount',
    );
    const total = expr('l10n_tn_tr_VAT_total_vat_due_tag').formula;
    expect(total.split('\n')).toHaveLength(7);
    expect(total.startsWith('l10n_tn_sale_7.vat_due +')).toBe(true);
    expect(total.endsWith('l10n_tn_vat_repayment.vat_due')).toBe(true);
    expect(total).toContain('+\n');
  });

  test('subformulas are kept, with the strict_range date scope default', () => {
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(13);
    expect(expr('l10n_tn_tr_VAT_purchase_thousand_base_amount_tag').subformula).toBe(
      'editable;rounding=2',
    );
    expect(expr('l10n_tn_tr_VAT_purchase_foreign_institution_base_amount_tag').subformula).toBe(
      'editable;rounding=2',
    );
    expect(expr('l10n_tn_tr_VAT_conclusion_vat_due_tag').subformula).toBe('if_above(TND(0))');
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(22);
    expect([...tags].filter((tag) => !TN_TAG_NAMES.includes(tag))).toEqual([]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('l10n_tn_tr_VAT_total_vat_due_tag').references.lineCodes).toEqual([
      'l10n_tn_sale_7',
      'l10n_tn_sale_13',
      'l10n_tn_sale_19',
      'l10n_tn_sale_6',
      'l10n_tn_sale_12',
      'l10n_tn_sale_18',
      'l10n_tn_vat_repayment',
    ]);
    expect(expr('l10n_tn_tr_VAT_conclusion_vat_due_tag').references.lineCodes).toEqual([
      'l10n_tn_vat_total',
    ]);
    expect(
      expr('l10n_tn_tr_VAT_conclusion_after_carryover_vat_due_tag').references.lineCodes,
    ).toEqual(['l10n_tn_vat_remaining', 'l10n_tn_vat_carryover', 'l10n_tn_vat_returned_amount']);
    expect(
      new Set(byEngine('aggregation').flatMap((expression) => expression.references.lineCodes))
        .size,
    ).toBe(21);
    expect(byEngine('account_codes')).toHaveLength(0);
  });

  test('the header keeps the XML configuration and the root-report defaults', () => {
    expect(TN_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.tn',
      rootReportRef: 'account.generic_tax_report',
      sequence: 0,
      searchBar: false,
      loadMoreLimit: 500,
      defaultOpeningDateFilter: 'previous_return_period',
      filterDateRange: true,
      filterUnfoldAll: false,
      filterGrowthComparison: true,
      filterPeriodComparison: true,
      filterJournals: false,
      filterPartner: false,
      filterShowDraft: true,
      filterUnreconciled: false,
      filterMultiCompany: 'tax_units',
      allowForeignVat: true,
      availabilityCondition: 'country',
      onlyTaxExigible: true,
      useFiscalPeriods: false,
    });
    expect(TN_TAX_REPORT.name).toEqual({ en_US: 'Tax Report' });
  });
});
