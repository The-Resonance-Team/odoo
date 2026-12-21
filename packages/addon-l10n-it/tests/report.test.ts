import { describe, expect, test } from 'bun:test';

import {
  IT_MONTHLY_VAT_REPORT,
  IT_TAXES,
  IT_TAX_REPORT_DATA,
  expressionEngine,
  expressionFormula,
  flattenReportRecord,
  normalizeTaxTagFormula,
  reportColumns,
  reportExpressions,
  reportLines,
  reportSequences,
  reportTaxTagNames,
  sectionReportXmlids,
  xmlEvalField,
  xmlFieldValue,
  xmlRefField,
  xmlTextField,
  type ItXmlRecord,
} from '@odoo/addon-l10n-it';

const data = IT_TAX_REPORT_DATA;

const counts = (report: ItXmlRecord) => ({
  columns: reportColumns(report).length,
  lines: reportLines(report).length,
  expressions: reportExpressions(report).length,
  all: flattenReportRecord(report).length,
});

describe('Italian tax report structure (l10n_it data/tax_report)', () => {
  test('pins every report record count', () => {
    expect(counts(data.monthly)).toEqual({ columns: 2, lines: 21, expressions: 26, all: 50 });
    expect(counts(data.withholding)).toEqual({ columns: 1, lines: 4, expressions: 4, all: 10 });
    expect(counts(data.annual)).toEqual({ columns: 0, lines: 0, expressions: 0, all: 1 });
    expect(data.annualSections.map((report) => report.xmlid)).toEqual([
      'tax_annual_report_vat_va',
      'tax_annual_report_vat_ve',
      'tax_annual_report_vat_vf',
      'tax_annual_report_vat_vh',
      'tax_annual_report_vat_vj',
      'tax_annual_report_vat_vl',
    ]);
    expect(data.annualSections.map(counts)).toEqual([
      { columns: 2, lines: 11, expressions: 8, all: 22 },
      { columns: 2, lines: 51, expressions: 31, all: 85 },
      { columns: 2, lines: 74, expressions: 73, all: 150 },
      { columns: 1, lines: 18, expressions: 0, all: 20 },
      { columns: 1, lines: 20, expressions: 0, all: 22 },
      { columns: 1, lines: 40, expressions: 8, all: 50 },
    ]);
  });

  test('the annual container references its six sections in order', () => {
    expect(sectionReportXmlids(data.annual)).toEqual(
      data.annualSections.map((report) => report.xmlid),
    );
    expect(data.annualSections.map((report) => report.xmlid)).toEqual(
      sectionReportXmlids(data.annual).map((xmlid) => xmlid),
    );
  });

  test('keeps ref, eval and text field values verbatim', () => {
    expect(xmlRefField(data.monthly, 'country_id')).toBe('base.it');
    expect(xmlRefField(data.monthly, 'root_report_id')).toBe('account.generic_tax_report');
    expect(xmlEvalField(data.monthly, 'allow_foreign_vat')).toBe('True');
    expect(xmlEvalField(data.monthly, 'integer_rounding')).toBe('False');
    expect(xmlTextField(data.monthly, 'name@it')).toBe('Liquidazione periodica IVA');
    expect(xmlFieldValue(data.monthly, 'missing')).toBeNull();
  });

  test('keeps a verbatim aggregation expression', () => {
    const expression = reportExpressions(data.monthly).find(
      (row) => row.xmlid === 'tax_monthly_report_line_vp14_vp14a_debit',
    );
    expect(expressionEngine(expression!)).toBe('aggregation');
    expect(expressionFormula(expression!)).toBe(
      '(VP6.debit + VP7.debit + VP12.debit) - (VP6.credit + VP8.credit + VP9.credit + VP10.credit + VP11.credit + VP13.credit)',
    );
    expect(xmlTextField(expression!, 'subformula')).toBe('if_above(EUR(0))');
  });

  test('assigns the XML loader sequences per document and model', () => {
    const monthly = reportSequences(data.monthly);
    expect(monthly).toHaveLength(24);
    expect(monthly[0]).toEqual({
      xmlid: 'tax_monthly_report_vat',
      model: 'account.report',
      sequence: 10,
      source: 'auto',
    });
    expect(monthly[1]).toMatchObject({ xmlid: 'tax_monthly_report_vat_debit', sequence: 20 });
    expect(monthly[2]).toMatchObject({ xmlid: 'tax_monthly_report_vat_credit', sequence: 30 });
    expect(monthly.find((row) => row.xmlid === 'tax_monthly_report_line_vp1')).toMatchObject({
      sequence: 40,
    });
    expect(
      monthly.find((row) => row.xmlid === 'tax_monthly_report_line_vp1_subcontracting'),
    ).toMatchObject({ sequence: 50 });
    expect(monthly.at(-1)).toMatchObject({ xmlid: 'tax_monthly_report_line_vp14', sequence: 240 });

    expect(reportSequences(data.withholding)).toHaveLength(6);
    expect(reportSequences(data.annual)).toEqual([
      { xmlid: 'tax_annual_report_vat', model: 'account.report', sequence: 10, source: 'auto' },
    ]);
  });

  test('an explicit section sequence does not advance the auto counter', () => {
    const va = reportSequences(data.annualSections[0]);
    expect(va).toHaveLength(14);
    expect(va[0]).toEqual({
      xmlid: 'tax_annual_report_vat_va',
      model: 'account.report',
      sequence: 1,
      source: 'explicit',
    });
    expect(va.slice(1, 5).map((row) => [row.xmlid, row.sequence])).toEqual([
      ['tax_annual_report_vat_balance_va', 10],
      ['tax_annual_report_vat_tax_va', 20],
      ['tax_annual_report_line_dag', 30],
      ['tax_annual_report_line_dag_section1', 40],
    ]);
    expect(va.at(-1)).toMatchObject({ xmlid: 'tax_annual_report_line_va13', sequence: 130 });
    expect(reportSequences(data.annualSections[1])).toHaveLength(54);
    expect(reportSequences(data.annualSections[2])).toHaveLength(77);
    expect(reportSequences(data.annualSections[3])).toHaveLength(20);
    expect(reportSequences(data.annualSections[4])).toHaveLength(22);
    expect(reportSequences(data.annualSections[5])).toHaveLength(42);
  });

  test('collects the tax tag names per report', () => {
    expect(reportTaxTagNames(data.monthly)).toEqual([
      '02',
      '03',
      '4v',
      '5v',
      'vp7',
      'vp8',
      'vp9',
      'vp10',
      'vp11',
      'vp12',
      'vp13',
    ]);
    expect(reportTaxTagNames(data.withholding)).toEqual(['RITV', 'ENASARCOV', 'RITA', 'ENASARCOA']);
    expect(reportTaxTagNames(data.annual)).toEqual([]);
    expect(reportTaxTagNames(data.annualSections[0])).toEqual([]);
    expect(reportTaxTagNames(data.annualSections[1])).toHaveLength(15);
    expect(reportTaxTagNames(data.annualSections[2])).toHaveLength(41);
    expect(reportTaxTagNames(data.annualSections[3])).toEqual([]);
    expect(reportTaxTagNames(data.annualSections[4])).toEqual([]);
    expect(reportTaxTagNames(data.annualSections[5])).toEqual([]);
  });

  test('63 report tax tags have no tax in the chart bundle', () => {
    const reports = [data.monthly, data.withholding, data.annual, ...data.annualSections];
    const reportTags = new Set(reports.flatMap((report) => reportTaxTagNames(report)));
    const chartTags = new Set(
      IT_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect(reportTags.size).toBe(71);
    expect(chartTags.size).toBe(20);
    const reportOnly = [...reportTags].filter((tag) => !chartTags.has(tag));
    expect(reportOnly).toHaveLength(63);
    expect(reportOnly).toContain('vp7');
    expect(reportOnly).toContain('vf1');
    expect(reportOnly).toContain('ve1');
    expect([...reportTags].filter((tag) => chartTags.has(tag)).sort()).toEqual([
      '02',
      '03',
      '4v',
      '5v',
      'ENASARCOA',
      'ENASARCOV',
      'RITA',
      'RITV',
    ]);
  });

  test('normalizes a tax tag formula like Odoo lstrip("-")', () => {
    expect(normalizeTaxTagFormula('-02')).toBe('02');
    expect(normalizeTaxTagFormula(' -02 ')).toBe('02');
    expect(normalizeTaxTagFormula('--vp7')).toBe('vp7');
    expect(normalizeTaxTagFormula('RITV')).toBe('RITV');
  });

  test('the monthly report accessor is the monthly bundle record', () => {
    expect(IT_MONTHLY_VAT_REPORT).toBe(data.monthly);
  });
});
