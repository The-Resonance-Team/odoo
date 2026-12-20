import { describe, expect, test } from 'bun:test';

import { CH_TAX_REPORT, swissTaxReportLine } from '@odoo/addon-l10n-ch';

const byXmlid = (xmlid: string) => {
  const line = CH_TAX_REPORT.lines.find((candidate) => candidate.xmlid === xmlid);
  if (!line) throw new Error(`missing report line ${xmlid}`);
  return line;
};

describe('CH_TAX_REPORT (l10n_ch account_tax_report_data.xml)', () => {
  test('header matches the account.report record', () => {
    expect(CH_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: 'Tax Report',
      rootReport: 'account.generic_tax_report',
      country: 'base.ch',
      allowForeignVat: true,
      availabilityCondition: 'country',
      columns: [{ name: 'Balance', expressionLabel: 'balance' }],
    });
  });

  test('every XML line and expression is represented', () => {
    expect(CH_TAX_REPORT.lines).toHaveLength(44);
    expect(CH_TAX_REPORT.lines.filter((line) => line.expression)).toHaveLength(32);
    expect(CH_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    expect(new Set(CH_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(44);
  });

  test('every parent reference exists', () => {
    const xmlids = new Set(CH_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CH_TAX_REPORT.lines) {
      if (line.parentXmlid) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
  });

  test('tax tag expressions keep their verbatim formulas', () => {
    expect(swissTaxReportLine('tax_ch_303a')).toMatchObject({
      parentXmlid: 'account_tax_report_line_supplies_1',
      expression: { label: 'balance', engine: 'tax_tags', formula: '-303a' },
    });
    expect(swissTaxReportLine('tax_ch_900')?.expression?.formula).toBe('-900');
    expect(swissTaxReportLine('tax_ch_205')?.expression?.formula).toBe('205');
    expect(swissTaxReportLine('unknown')).toBeUndefined();
  });

  test('aggregation formulas are pinned', () => {
    expect(swissTaxReportLine('tax_ch_200')?.aggregationFormula).toBe(
      'tax_ch_302a.balance + tax_ch_303a.balance + tax_ch_312a.balance + tax_ch_313a.balance + tax_ch_342a.balance + tax_ch_343a.balance + tax_ch_205.balance + tax_ch_289.balance',
    );
    expect(swissTaxReportLine('tax_ch_289')?.aggregationFormula).toBe(
      'tax_ch_220.balance + tax_ch_221.balance + tax_ch_225.balance + tax_ch_230.balance + tax_ch_235.balance + tax_ch_280.balance',
    );
    expect(byXmlid('account_tax_report_line_chtax_299').aggregationFormula).toBe(
      'tax_ch_200.balance - tax_ch_289.balance',
    );
    expect(swissTaxReportLine('tax_ch_399')?.aggregationFormula).toBe(
      'tax_ch_302b.balance + tax_ch_303b.balance + tax_ch_312b.balance + tax_ch_313b.balance + tax_ch_342b.balance + tax_ch_343b.balance + tax_ch_382b.balance + tax_ch_383b.balance',
    );
    expect(swissTaxReportLine('tax_ch_479')?.aggregationFormula).toBe(
      'tax_ch_400.balance + tax_ch_405.balance + tax_ch_410.balance - tax_ch_415.balance - tax_ch_420.balance',
    );
  });

  test('the two calculation result lines use the aggregation engine', () => {
    expect(byXmlid('account_tax_report_line_chtax_500').expression).toEqual({
      label: 'balance',
      engine: 'aggregation',
      formula: 'tax_ch_399.balance - tax_ch_479.balance',
      subformula: 'if_above(CHF(0))',
    });
    expect(byXmlid('account_tax_report_line_chtax_510').expression).toEqual({
      label: 'balance',
      engine: 'aggregation',
      formula: 'tax_ch_479.balance - tax_ch_399.balance',
      subformula: 'if_above(CHF(0))',
    });
  });
});
