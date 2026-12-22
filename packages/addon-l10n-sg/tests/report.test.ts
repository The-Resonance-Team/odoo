import { describe, expect, test } from 'bun:test';

import { SG_TAG_NAMES, SG_TAX_REPORT } from '@odoo/addon-l10n-sg';

const lineByXmlid = new Map(SG_TAX_REPORT.lines.map((line) => [line.xmlid, line]));

describe('SG tax report structure (account_tax_report_data.xml)', () => {
  test('header: Tax Report, SG country, generic tax report root, country availability', () => {
    expect(SG_TAX_REPORT.xmlid).toBe('tax_report');
    expect(SG_TAX_REPORT.name).toEqual({ en_US: 'Tax Report' });
    expect(SG_TAX_REPORT.countryRef).toBe('base.sg');
    expect(SG_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(SG_TAX_REPORT.allowForeignVat).toBe(true);
    expect(SG_TAX_REPORT.availabilityCondition).toBe('country');
    expect(SG_TAX_REPORT.sequence).toBe(10);
  });

  test('one column, Balance, sequence 20, figure type left to the database default', () => {
    expect(SG_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance' },
        expressionLabel: 'balance',
        figureType: null,
      },
    ]);
  });

  test('28 lines, 7 roots, depth-first sequences 30 to 300', () => {
    expect(SG_TAX_REPORT.lines).toHaveLength(28);
    expect(SG_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(7);
    expect(SG_TAX_REPORT.lines[0]?.sequence).toBe(30);
    expect(SG_TAX_REPORT.lines.at(-1)?.sequence).toBe(300);
    for (const line of SG_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineByXmlid.has(line.parentXmlid)).toBe(true);
    }
  });

  test('19 XML expressions plus 4 aggregation expressions from line shortcuts', () => {
    const expressions = SG_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(expressions.filter((e) => !e.generatedByLineShortcut)).toHaveLength(19);
    expect(expressions.filter((e) => e.generatedByLineShortcut)).toHaveLength(4);
    expect(
      SG_TAX_REPORT.lines
        .filter((line) => line.aggregationFormula !== null)
        .map((line) => line.xmlid),
    ).toEqual([
      'account_tax_report_line_total_supplies',
      'account_tax_report_line_total_gst_paid_iras',
      'account_tax_report_line_deferment_net_gst',
      'account_tax_report_line_deferment_total_18_19',
    ]);
  });

  test('Box 1 line keeps its three expressions and their verbatim formulas', () => {
    const line = lineByXmlid.get('account_tax_report_line_std_rated_supplies');
    expect(line?.code).toBe('BOX1');
    expect(line?.expressions.map((e) => [e.label, e.engine, e.formula])).toEqual([
      ['balance', 'aggregation', 'BOX1.sub_balance_a + BOX1.sub_balance_b'],
      ['sub_balance_a', 'tax_tags', '-Box 1'],
      ['sub_balance_b', 'tax_tags', 'Box 1_P'],
    ]);
    expect(line?.expressions.map((e) => e.references.tags)).toEqual([[], ['Box 1'], ['Box 1_P']]);
  });

  test('Box 13 keeps its cross-report subformula', () => {
    const expression = lineByXmlid
      .get('account_tax_report_line_revenues_accounting_period')
      ?.expressions.find((e) => e.engine === 'aggregation');
    expect(expression?.formula).toBe('REV.balance');
    expect(expression?.subformula).toBe('cross_report(account_reports.profit_and_loss)');
    expect(expression?.references.lineCodes).toEqual(['REV']);
  });

  test('every expression records strict_range unless the XML says otherwise', () => {
    for (const line of SG_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        expect(expression.dateScope).toBe('strict_range');
        expect(expression.carryoverTarget).toBeNull();
      }
    }
  });

  test('foldability: children always_unfolded, aggregation never_unfolded, tags always_unfolded', () => {
    expect(lineByXmlid.get('account_tax_report_line_supplies')?.foldability).toBe(
      'always_unfolded',
    );
    expect(lineByXmlid.get('account_tax_report_line_std_rated_supplies')?.foldability).toBe(
      'never_unfolded',
    );
    expect(lineByXmlid.get('account_tax_report_line_zero_rated_supplies')?.foldability).toBe(
      'always_unfolded',
    );
    expect(lineByXmlid.get('account_tax_report_line_revenues_accounting_period')?.foldability).toBe(
      'never_unfolded',
    );
  });

  test('report tag references are the 14 tax tags plus report-only Box 10/11/12', () => {
    const tags = [
      ...new Set(
        SG_TAX_REPORT.lines.flatMap((line) =>
          line.expressions.flatMap((expression) => expression.references.tags),
        ),
      ),
    ];
    expect(tags).toHaveLength(17);
    for (const tag of SG_TAG_NAMES) expect(tags).toContain(tag);
    expect(tags.filter((tag) => !SG_TAG_NAMES.includes(tag)).sort()).toEqual([
      'Box 10',
      'Box 11',
      'Box 12',
    ]);
  });
});
