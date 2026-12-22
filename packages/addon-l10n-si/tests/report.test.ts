import { describe, expect, test } from 'bun:test';

import { siTaxReport, SI_REPORT_COUNTS, SI_TAX_REPORTS } from '../index';

describe('SI tax report structures', () => {
  // Generated from l10n_si/data/account_tax_report_*_data.xml.
  test('the pinned counts match the structures', () => {
    expect(SI_REPORT_COUNTS.reports).toBe(SI_TAX_REPORTS.length);
    expect(SI_REPORT_COUNTS.columns).toBe(
      SI_TAX_REPORTS.reduce((n, report) => n + report.columns.length, 0),
    );
    expect(SI_REPORT_COUNTS.lines).toBe(
      SI_TAX_REPORTS.reduce((n, report) => n + report.lines.length, 0),
    );
    expect(SI_REPORT_COUNTS.expressions).toBe(
      SI_TAX_REPORTS.reduce(
        (n, report) => n + report.lines.reduce((m, line) => m + line.expressions.length, 0),
        0,
      ),
    );
  });

  test('carries the four Slovenian reports', () => {
    expect(SI_TAX_REPORTS.map((report) => report.xmlid)).toEqual([
      'tax_report',
      'tax_report_ir',
      'tax_report_pd',
      'tax_report_pr',
    ]);
    for (const report of SI_TAX_REPORTS) {
      expect(report.countryRef).toBe('base.si');
      expect(report.rootReportRef).toBe('account.generic_tax_report');
      expect(report.columns).toHaveLength(1);
      expect(report.columns[0]?.expressionLabel).toBe('balance');
    }
  });

  test('reproduces the XML-loader auto sequences', () => {
    const main = siTaxReport('tax_report');
    // First sequence-bearing record of the file gets 0 (Python falsy 0 is not
    // assigned), then the counter advances by 10.
    expect(main?.sequence).toBe(0);
    expect(main?.columns[0]?.sequence).toBe(10);
    expect(main?.lines[0]?.sequence).toBe(20);
    // The IR report sets an explicit sequence on line ir_10a.
    const ir10a = siTaxReport('tax_report_ir')?.lines.find(
      (line) => line.xmlid === 'tax_report_ir_10a',
    );
    expect(ir10a?.sequence).toBe(3200);
  });

  test('reproduces _compute_foldability', () => {
    const main = siTaxReport('tax_report');
    // A line with children is always unfolded.
    expect(main?.lines.find((line) => line.xmlid === 'tax_report_I')?.foldability).toBe(
      'always_unfolded',
    );
    // A leaf with an aggregation expression is never unfolded.
    expect(main?.lines.find((line) => line.xmlid === 'tax_report_51')?.foldability).toBe(
      'never_unfolded',
    );
    // A leaf with a tax_tags expression is always unfolded.
    expect(main?.lines.find((line) => line.xmlid === 'tax_report_11')?.foldability).toBe(
      'always_unfolded',
    );
  });

  test('records what each formula reads', () => {
    const main = siTaxReport('tax_report');
    expect(
      main?.lines.find((line) => line.xmlid === 'tax_report_11')?.expressions[0],
    ).toMatchObject({
      engine: 'tax_tags',
      formula: '-11',
      references: { tags: ['11'], lineCodes: [], accountCodes: [] },
    });
    expect(main?.lines.find((line) => line.xmlid === 'tax_report_I')?.expressions[0]).toMatchObject(
      {
        engine: 'aggregation',
        references: { lineCodes: ['c11', 'c11a', 'c12', 'c13', 'c14', 'c15'] },
      },
    );
    expect(
      main?.lines.find((line) => line.xmlid === 'tax_report_51')?.expressions[0]?.subformula,
    ).toBe('if_above(EUR(0))');
    expect(siTaxReport('tax_report_pd')?.lines[0]?.expressions[0]?.references.tags).toEqual([
      'pd_a3',
    ]);
  });

  test('every aggregation reference resolves to a report line code', () => {
    const codes = new Set(
      SI_TAX_REPORTS.flatMap((report) => report.lines.map((line) => line.code)).filter(
        (code): code is string => code !== null,
      ),
    );
    for (const report of SI_TAX_REPORTS) {
      for (const line of report.lines) {
        for (const expression of line.expressions) {
          for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
        }
      }
    }
  });

  test('parents resolve to lines of the same report', () => {
    for (const report of SI_TAX_REPORTS) {
      const xmlids = new Set(report.lines.map((line) => line.xmlid));
      for (const line of report.lines) {
        if (line.parentXmlid) expect(xmlids.has(line.parentXmlid)).toBe(true);
      }
    }
  });

  test('siTaxReport returns undefined for an unknown xmlid', () => {
    expect(siTaxReport('nope')).toBeUndefined();
  });
});
