import { describe, expect, test } from 'bun:test';

import { TW_TAX_REPORTS, twTaxReport, type TwReportLine } from '@odoo/addon-l10n-tw';

const report = (xmlid: string) => {
  const row = twTaxReport(xmlid);
  if (!row) throw new Error(`missing report ${xmlid}`);
  return row;
};
const line = (reportXmlid: string, code: string): TwReportLine => {
  const row = report(reportXmlid).lines.find((entry) => entry.code === code);
  if (!row) throw new Error(`missing line ${code}`);
  return row;
};
const expression = (reportXmlid: string, xmlid: string) => {
  for (const entry of report(reportXmlid).lines) {
    const found = entry.expressions.find((candidate) => candidate.xmlid === xmlid);
    if (found) return found;
  }
  throw new Error(`missing expression ${xmlid}`);
};

describe('l10n_tw tax reports (tax_report_401/403/404.xml)', () => {
  test('pins the three report headers', () => {
    expect(TW_TAX_REPORTS.map((row) => row.xmlid)).toEqual([
      'l10n_tw_tax_report_401',
      'l10n_tw_tax_report_403',
      'l10n_tw_tax_report_404',
    ]);
    for (const row of TW_TAX_REPORTS) {
      expect(row.sequence).toBe(10);
      expect(row.rootReportRef).toBe('account.generic_tax_report');
      expect(row.countryRef).toBe('base.tw');
      expect(row.filterMultiCompany).toBe('tax_units');
      expect(row.defaultOpeningDateFilter).toBe('previous_return_period');
      expect(row.onlyTaxExigible).toBe(true);
      expect(row.name.zh_TW).toMatch(/^40[134] 稅務報表$/);
      expect(row.columns.map((column) => column.expressionLabel)).toEqual(['balance', 'tax']);
      expect(row.columns.map((column) => column.sequence)).toEqual([20, 30]);
      expect(row.columns[0]?.name).toEqual({ en_US: 'Balance', zh_TW: '結餘' });
    }
  });

  test('pins the structure counts', () => {
    const counts = TW_TAX_REPORTS.map((row) => [
      row.xmlid,
      row.lines.length,
      row.lines.reduce((sum, entry) => sum + entry.expressions.length, 0),
    ]);
    expect(counts).toEqual([
      ['l10n_tw_tax_report_401', 49, 64],
      ['l10n_tw_tax_report_403', 76, 101],
      ['l10n_tw_tax_report_404', 19, 26],
    ]);
  });

  test('reproduces the auto_sequence order and the parent tree', () => {
    expect(line('l10n_tw_tax_report_401', 'TW_401_S').sequence).toBe(40);
    expect(line('l10n_tw_tax_report_401', 'TW_401_OT').sequence).toBe(50);
    expect(line('l10n_tw_tax_report_401', 'TW_401_5_VAT').sequence).toBe(60);
    expect(line('l10n_tw_tax_report_401', 'TW_401_1').sequence).toBe(70);
    expect(line('l10n_tw_tax_report_401', 'TW_401_OT').parentXmlid).toBe(
      'l10n_tw_tax_report_401_tw_401_s',
    );
    expect(line('l10n_tw_tax_report_401', 'TW_401_1').parentXmlid).toBe(
      'l10n_tw_tax_report_401_tw_401_5_vat',
    );
    expect(line('l10n_tw_tax_report_401', 'TW_401_S').parentXmlid).toBeNull();
  });

  test('reproduces _compute_foldability', () => {
    // children => always_unfolded
    expect(line('l10n_tw_tax_report_401', 'TW_401_S').foldability).toBe('always_unfolded');
    // tax_tags only => always_unfolded
    expect(line('l10n_tw_tax_report_401', 'TW_401_1').foldability).toBe('always_unfolded');
    // aggregation => never_unfolded
    expect(line('l10n_tw_tax_report_401', 'TW_401_21').foldability).toBe('never_unfolded');
    // explicit XML value wins
    expect(line('l10n_tw_tax_report_401', 'TW_401_TC').foldability).toBe('foldable');
  });

  test('keeps the leading space of the " P VAT EX 73" formula', () => {
    expect(
      expression('l10n_tw_tax_report_401', 'l10n_tw_tax_report_401_tw_401_48_sub_balance_b')
        .formula,
    ).toBe(' P VAT EX 73');
  });

  test('pins an aggregation formula with its subformula', () => {
    expect(
      expression('l10n_tw_tax_report_401', 'l10n_tw_tax_report_401_tw_401_113_balance'),
    ).toEqual({
      xmlid: 'l10n_tw_tax_report_401_tw_401_113_balance',
      label: 'balance',
      engine: 'aggregation',
      formula: '(TW_401_23.balance * 0.05) + TW_401_47.tax',
      subformula: 'if_above(TWD(0))',
    });
  });

  test('pins the 403 external engine expressions', () => {
    const external = report('l10n_tw_tax_report_403').lines.flatMap((entry) =>
      entry.expressions.filter((candidate) => candidate.engine === 'external'),
    );
    expect(external.map((entry) => [entry.xmlid, entry.formula, entry.subformula])).toEqual([
      ['l10n_tw_tax_report_403_tw_403_62_balance', 'sum', 'editable;rounding=2'],
      ['l10n_tw_tax_report_403_tw_403_105_balance', 'sum', 'editable;rounding=2'],
      ['l10n_tw_tax_report_403_tw_403_109_balance', 'sum', 'editable;rounding=2'],
    ]);
  });

  test('keeps the 404 GBRT report small and separate', () => {
    expect(report('l10n_tw_tax_report_404').lines).toHaveLength(19);
    expect(line('l10n_tw_tax_report_404', 'TW_404-GBRT').parentXmlid).toBe(
      'l10n_tw_tax_report_404_tw_404_s',
    );
    expect(line('l10n_tw_tax_report_404', 'TW_404_52').name).toEqual({
      en_US: '52 25% Special Dining Industry',
      zh_TW: '52 25% 特種飲食業',
    });
  });
});
