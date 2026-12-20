import { describe, expect, test } from 'bun:test';

import {
  AU_TAXES,
  AU_TAX_REPORTS,
  AU_TAX_TAG_NAMES,
  auAllReportTaxTagNames,
  auReportAccountCodePrefixes,
  auReportAggregationLineCodes,
  auReportByXmlid,
  auReportExpression,
  auReportLineByCode,
  auReportTaxTagNames,
} from '@odoo/addon-l10n-au';

describe('AU BAS tax report structures (bas_a..bas_y.xml)', () => {
  test('record counts', () => {
    expect(AU_TAX_REPORTS.counts).toEqual({
      reports: 10,
      columns: 10,
      lines: 520,
      expressions: 478,
      taxTagExpressions: 193,
      aggregationExpressions: 225,
      accountCodesExpressions: 6,
      domainExpressions: 12,
      externalExpressions: 42,
    });
    expect(AU_TAX_REPORTS.reports).toHaveLength(10);
  });

  test('ten BAS reports, one per file, all on the generic tax report', () => {
    expect(AU_TAX_REPORTS.reports.map((report) => report.xmlid)).toEqual([
      'l10n_au_bas_a',
      'l10n_au_bas_c',
      'l10n_au_bas_d',
      'l10n_au_bas_f',
      'l10n_au_bas_g',
      'l10n_au_bas_u',
      'l10n_au_bas_v',
      'l10n_au_bas_w',
      'l10n_au_bas_x',
      'l10n_au_bas_y',
    ]);
    expect(AU_TAX_REPORTS.reports.map((report) => report.name.en_US)).toEqual([
      'BAS A',
      'BAS C',
      'BAS D',
      'BAS F',
      'BAS G',
      'BAS U',
      'BAS V',
      'BAS W',
      'BAS X',
      'BAS Y',
    ]);
    for (const report of AU_TAX_REPORTS.reports) {
      expect(report.sequence).toBe(10);
      expect(report.rootReportXmlid).toBe('account.generic_tax_report');
      expect(report.countryXmlid).toBe('base.au');
      expect(report.filterMultiCompany).toBe('tax_units');
      expect(report.allowForeignVat).toBe(true);
      expect(report.defaultOpeningDateFilter).toBe('previous_return_period');
      expect(report.onlyTaxExigible).toBe(true);
      expect(report.columns).toHaveLength(1);
      expect(report.columns[0]?.sequence).toBe(20);
      expect(report.columns[0]?.expressionLabel).toBe('balance');
      expect(report.columns[0]?.name).toEqual({ en_US: 'Amount' });
    }
  });

  test('per-report line and expression counts', () => {
    expect(
      AU_TAX_REPORTS.reports.map((report) => [report.lines.length, report.expressions.length]),
    ).toEqual([
      [53, 50],
      [64, 62],
      [34, 27],
      [41, 34],
      [64, 62],
      [54, 51],
      [65, 63],
      [36, 29],
      [43, 36],
      [66, 64],
    ]);
  });

  test('BAS A header line and its three children', () => {
    const report = auReportByXmlid('l10n_au_bas_a');
    expect(report).toBeDefined();
    expect(report?.lines[0]).toMatchObject({
      xmlid: 'l10n_au_bas_a_gst',
      code: 'GST',
      name: { en_US: 'Goods and Services Tax' },
      hierarchyLevel: 0,
      sequence: 30,
      parentXmlid: null,
      foldability: 'always_unfolded',
      childXmlids: ['l10n_au_bas_a_gst_owed', 'l10n_au_bas_a_gst_paid', 'l10n_au_bas_a_gst_calc'],
    });
  });

  test('G9 divides G8 by eleven and is never folded', () => {
    const report = auReportByXmlid('l10n_au_bas_a');
    if (!report) throw new Error('missing BAS A');
    const line = auReportLineByCode(report, 'G9');
    expect(line?.foldability).toBe('never_unfolded');
    expect(line?.expressions).toEqual([
      {
        xmlid: 'l10n_au_bas_a_g9_balance',
        lineXmlid: 'l10n_au_bas_a_g9',
        label: 'balance',
        engine: 'aggregation',
        formula: 'G8.balance/11',
        subformula: null,
        sequence: 290,
        references: {
          taxTags: [],
          lineCodes: ['G8'],
          foreignLineCodes: [],
          accountCodes: [],
        },
      },
    ]);
  });

  test('W5 sums the withheld amounts W2, W3 and W4', () => {
    const report = auReportByXmlid('l10n_au_bas_a');
    if (!report) throw new Error('missing BAS A');
    const w5 = auReportLineByCode(report, 'W5');
    expect(w5?.expressions[0]?.formula).toBe('W2.balance+W3.balance+W4.balance');
    expect(w5?.expressions[0]?.references.lineCodes).toEqual(['W2', 'W3', 'W4']);
  });

  test('T1 is a pair of domain expressions aggregated by its own sub-balances', () => {
    const report = auReportByXmlid('l10n_au_bas_a');
    if (!report) throw new Error('missing BAS A');
    const t1 = auReportLineByCode(report, 'T1');
    expect(t1?.foldability).toBe('never_unfolded');
    expect(
      t1?.expressions.map((expression) => [
        expression.label,
        expression.engine,
        expression.formula,
        expression.subformula,
      ]),
    ).toEqual([
      ['sub_balance', 'domain', "[('account_id.account_type', '=', 'income')]", '-sum'],
      ['sub_balance2', 'domain', "[('account_id.account_type', '=', 'income_other')]", '-sum'],
      ['balance', 'aggregation', 'T1.sub_balance+T1.sub_balance2', null],
    ]);
  });

  test('T7 is an external editable expression rounded to 2', () => {
    const report = auReportByXmlid('l10n_au_bas_a');
    if (!report) throw new Error('missing BAS A');
    expect(auReportExpression(report, 'l10n_au_bas_a_t7_balance')).toEqual({
      xmlid: 'l10n_au_bas_a_t7_balance',
      lineXmlid: 'l10n_au_bas_a_t7',
      label: 'balance',
      engine: 'external',
      formula: 'most_recent',
      subformula: 'editable;rounding=2',
      sequence: 670,
      references: { taxTags: [], lineCodes: [], foreignLineCodes: [], accountCodes: [] },
    });
  });

  test('foldability follows _compute_foldability with no groupby', () => {
    const all = AU_TAX_REPORTS.reports.flatMap((report) => report.lines);
    expect(all.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(303);
    expect(all.filter((line) => line.foldability === 'never_unfolded')).toHaveLength(217);
    expect(all.filter((line) => line.foldability === 'foldable')).toHaveLength(0);
    // A line with children is always unfolded even when it also aggregates.
    const withChildren = all.filter((line) => line.childXmlids.length > 0);
    expect(withChildren.every((line) => line.foldability === 'always_unfolded')).toBe(true);
  });

  test('the report tax tags are the tax-bundle tags plus 1D and 7', () => {
    expect(auAllReportTaxTagNames()).toEqual([
      'G1',
      'G2',
      'G3',
      'G4',
      'G10',
      'G11',
      'G7',
      'G13',
      'G14',
      'G15',
      'G18',
      'ONLY',
      'W1',
      'W2',
      'W4',
      'W3',
      'T7',
      '7',
      '1C',
      '1E',
      'F1',
      '1D',
      '1F',
      '7A',
      '7C',
      '7D',
    ]);
    const reportTags = auAllReportTaxTagNames();
    expect(reportTags.filter((name) => !AU_TAX_TAG_NAMES.includes(name))).toEqual(['7', '1D']);
    expect(AU_TAX_TAG_NAMES.filter((name) => !reportTags.includes(name))).toEqual([
      'l10n_au.tax_withheld_tag',
      'Service',
      'l10n_au.service_tag',
    ]);
    const bundleTags = new Set(
      AU_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    for (const name of reportTags.filter((tag) => tag !== '1D' && tag !== '7')) {
      expect(bundleTags.has(name)).toBe(true);
    }
  });

  test('every aggregation reference resolves inside its own report', () => {
    for (const report of AU_TAX_REPORTS.reports) {
      const codes = new Set(report.lines.map((line) => line.code).filter(Boolean));
      for (const expression of report.expressions) {
        expect(expression.references.foreignLineCodes).toEqual([]);
        for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      }
      for (const code of auReportAggregationLineCodes(report)) expect(codes.has(code)).toBe(true);
    }
  });

  test('BAS A reads its tax tags in line order', () => {
    const report = auReportByXmlid('l10n_au_bas_a');
    if (!report) throw new Error('missing BAS A');
    expect(auReportTaxTagNames(report)).toEqual([
      'G1',
      'G2',
      'G3',
      'G4',
      'G10',
      'G11',
      'G7',
      'G13',
      'G14',
      'G15',
      'G18',
      'ONLY',
      'W1',
      'W2',
      'W4',
      'W3',
      'T7',
      '7',
    ]);
  });

  test('account_codes expressions read the 92 prefix in six reports', () => {
    expect(
      AU_TAX_REPORTS.reports
        .filter((report) => auReportAccountCodePrefixes(report).length > 0)
        .map((report) => report.xmlid),
    ).toEqual([
      'l10n_au_bas_a',
      'l10n_au_bas_c',
      'l10n_au_bas_g',
      'l10n_au_bas_u',
      'l10n_au_bas_v',
      'l10n_au_bas_y',
    ]);
    const report = auReportByXmlid('l10n_au_bas_a');
    if (!report) throw new Error('missing BAS A');
    expect(auReportAccountCodePrefixes(report)).toEqual(['92']);
    expect(auReportByXmlid('l10n_au_bas_b')).toBeUndefined();
  });
});
