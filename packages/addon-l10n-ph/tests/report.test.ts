import { describe, expect, test } from 'bun:test';

import { PH_TAXES, PH_TAX_REPORTS, phTaxReport } from '@odoo/addon-l10n-ph';

const allLines = PH_TAX_REPORTS.flatMap((report) => report.lines);
const allExpressions = allLines.flatMap((line) => line.expressions);

describe('PH tax report structure (account_tax_report_data.xml)', () => {
  test('two reports: 2550Q (VAT) then 2551Q (percentage tax)', () => {
    expect(PH_TAX_REPORTS.map((report) => [report.xmlid, report.name])).toEqual([
      ['vat', '2550Q'],
      ['percentage_tax', '2551Q'],
    ]);
    expect(phTaxReport('vat')?.name).toBe('2550Q');
    expect(phTaxReport('missing')).toBeUndefined();
  });

  test('the auto-sequence counter is shared across reports, columns and lines', () => {
    const [vat, percentageTax] = PH_TAX_REPORTS;
    expect(vat?.sequence).toBe(10);
    expect(vat?.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(vat?.lines[0]?.sequence).toBe(40);
    expect(vat?.lines.at(-1)?.sequence).toBe(520);
    expect(percentageTax?.sequence).toBe(530);
    expect(percentageTax?.columns.map((column) => column.sequence)).toEqual([540, 550, 560]);
    expect(percentageTax?.lines[0]?.sequence).toBe(570);
    expect(percentageTax?.lines.at(-1)?.sequence).toBe(810);
  });

  test('counts: 74 lines and 93 expressions', () => {
    expect(PH_TAX_REPORTS.map((report) => report.lines.length)).toEqual([49, 25]);
    expect(allLines).toHaveLength(74);
    expect(allExpressions).toHaveLength(93);
  });

  test('engines: 31 aggregation, 37 tax_tags, 23 external, 2 account_codes', () => {
    const counts = allExpressions.reduce<Record<string, number>>((acc, expression) => {
      acc[expression.engine] = (acc[expression.engine] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ aggregation: 31, tax_tags: 37, external: 23, account_codes: 2 });
  });

  test('foldability: 26 always unfolded, 48 never unfolded', () => {
    const counts = allLines.reduce<Record<string, number>>((acc, line) => {
      acc[line.foldability] = (acc[line.foldability] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ always_unfolded: 26, never_unfolded: 48 });
  });

  test('every parent, aggregation reference and line code resolves in its report', () => {
    for (const report of PH_TAX_REPORTS) {
      const codes = new Set(report.lines.map((line) => line.code));
      expect(codes.size).toBe(report.lines.length);
      const xmlids = new Set(report.lines.map((line) => line.xmlid));
      for (const line of report.lines) {
        if (line.parentXmlid) expect(xmlids.has(line.parentXmlid), line.parentXmlid).toBe(true);
        for (const expression of line.expressions) {
          for (const code of expression.references.lineCodes) {
            expect(codes.has(code), `${expression.xmlid} -> ${code}`).toBe(true);
          }
        }
      }
    }
  });

  test('the tax tags the report reads are exactly the tags the tax bundle defines', () => {
    const reportTags = new Set(allExpressions.flatMap((expression) => expression.references.tags));
    const bundleTags = new Set(
      PH_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...reportTags].sort()).toEqual([...bundleTags].sort());
  });

  test('report flags from the XML', () => {
    for (const report of PH_TAX_REPORTS) {
      expect(report.countryRef).toBe('base.ph');
      expect(report.rootReportRef).toBe('account.generic_tax_report');
      expect(report.filterMultiCompany).toBe('tax_units');
      expect(report.defaultOpeningDateFilter).toBe('previous_return_period');
      expect(report.onlyTaxExigible).toBe(true);
    }
    expect(PH_TAX_REPORTS.map((report) => report.activeFallback)).toEqual([true, false]);
  });

  test('the two account-code references of the report data', () => {
    const accountCodes = allExpressions.flatMap((expression) => expression.references.accountCodes);
    expect(accountCodes.sort()).toEqual(['110202', '200307']);
  });
});
