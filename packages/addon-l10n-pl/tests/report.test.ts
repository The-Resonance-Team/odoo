import { describe, expect, test } from 'bun:test';

import { PL_TAX_REPORT, PL_TAX_TAG_NAMES, type PlReportExpression } from '@odoo/addon-l10n-pl';

const expressions: readonly PlReportExpression[] = PL_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(
  PL_TAX_REPORT.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): PlReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly PlReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('PL tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 47 lines, 50 expressions', () => {
    expect(PL_TAX_REPORT.columns).toHaveLength(1);
    expect(PL_TAX_REPORT.lines).toHaveLength(47);
    expect(expressions).toHaveLength(50);
    expect(byEngine('tax_tags')).toHaveLength(42);
    expect(byEngine('aggregation')).toHaveLength(5);
    expect(byEngine('external')).toHaveLength(3);
    expect(byEngine('text')).toHaveLength(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(PL_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(47);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(50);
    expect(lineCodes.size).toBe(45); // 2 total lines have no code
    for (const line of PL_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(PL_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of PL_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      PL_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.xmlid),
    ).toEqual([
      'account_tax_report_line_razem_c',
      'account_tax_report_line_razem_d',
      'account_tax_report_line_do_przeniesienia',
    ]);
    expect(PL_TAX_REPORT.sequence).toBe(10);
    expect(PL_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(PL_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      PL_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
    expect(new Set(PL_TAX_REPORT.lines.map((line) => line.hierarchyLevel))).toEqual(new Set([0]));
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      PL_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of PL_TAX_REPORT.lines) {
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
      PL_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(44);
    expect(
      PL_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(3);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_kraj_zwolnione_tag').formula).toBe('-K_10');
    expect(expr('account_tax_report_line_poza_kraj_tag_rc').formula).toBe('K_11rc');
    expect(expr('account_tax_report_line_do_przeniesienia_formula').formula).toBe(
      'PLTAXD.balance + PLTAX_49.balance + PLTAX_50.balance - PLTAXC.balance',
    );
    expect(
      PL_TAX_REPORT.lines.find((line) => line.xmlid === 'account_tax_report_line_podatek_razem_c')
        ?.aggregationFormula,
    ).toBe(
      'PLTAXC_04_16.balance + PLTAXC_05_18.balance + PLTAXC_06_20.balance + PLTAXC_09_24.formula + PLTAXC_10_26.balance + PLTAXC_11_28.balance + PLTAXC_12_32.balance + PLTAXC_12_33.balance + PLTAXC_01_34.balance',
    );
    expect(expr('account_tax_report_line_podatek_deklaracji_applied_carryover').formula).toBe(
      'most_recent',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_line_podatek_deklaracji_applied_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expr('tax_report_line_do_przeniesienia_carryover').subformula).toBe('if_above(EUR(0))');
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(3);
    expect(expr('tax_report_line_do_przeniesienia_carryover').carryoverTarget).toBe(
      'PLTAXC_39._applied_carryover_balance',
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
    expect(tags.size).toBe(42);
    const known = new Set(PL_TAX_TAG_NAMES);
    expect([...tags].filter((tag) => !known.has(tag)).sort()).toEqual([
      'K_33',
      'K_34',
      'K_35',
      'K_36',
      'K_39',
      'K_40',
      'K_41',
      'K_44',
      'K_45',
      'K_46',
      'K_47',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_do_przeniesienia_formula').references.lineCodes).toEqual([
      'PLTAXD',
      'PLTAX_49',
      'PLTAX_50',
      'PLTAXC',
    ]);
    expect(
      expr('account_tax_report_line_podatek_nabycie_towarow_formula').references.lineCodes,
    ).toEqual(['PLTAXC_09_24', 'PLTAXC_10_35']);
  });

  test('aggregation_formula shortcuts are kept and resolve', () => {
    const withFormula = PL_TAX_REPORT.lines.filter((line) => line.aggregationFormula !== null);
    expect(withFormula).toHaveLength(6);
    expect(
      PL_TAX_REPORT.lines.find((line) => line.xmlid === 'account_tax_report_line_do_przeniesienia')
        ?.aggregationFormula,
    ).toBeNull(); // the XML field is eval="False"
    for (const line of withFormula) {
      for (const match of line.aggregationFormula?.matchAll(/([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/g) ??
        []) {
        expect(lineCodes.has(match[1])).toBe(true);
      }
    }
  });

  test('the header keeps the XML configuration and inherited root defaults', () => {
    expect(PL_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      countryRef: 'base.pl',
      rootReportRef: 'account.generic_tax_report',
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
    });
    expect(PL_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', pl_PL: 'Raporty Podatkowe' });
    expect(PL_TAX_REPORT.columns[0]).toMatchObject({
      xmlid: 'tax_report_balance',
      expressionLabel: 'balance',
      figureType: 'monetary',
      name: { en_US: 'Balance', pl_PL: 'Saldo' },
    });
  });
});
