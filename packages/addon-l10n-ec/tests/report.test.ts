import { describe, expect, test } from 'bun:test';

import {
  EC_REPORT_COUNTS,
  EC_TAX_REPORTS,
  ecReportChildren,
  ecReportTaxTagNames,
  ecTaxReport,
} from '@odoo/addon-l10n-ec';

describe('Ecuador tax report structures (account_tax_report_data.xml)', () => {
  test('row counts match the XML', () => {
    expect(EC_REPORT_COUNTS).toEqual({
      reports: 3,
      columns: 3,
      lines: 385,
      expressions: 256,
      taxTagReferences: 256,
    });
    expect(EC_TAX_REPORTS.map((report) => report.xmlid)).toEqual([
      'tax_report_104',
      'tax_report_103',
      'tax_report_105',
    ]);
    expect(EC_TAX_REPORTS.map((report) => report.lines.length)).toEqual([157, 226, 2]);
  });

  test('Report 104 header keeps the XML values', () => {
    const report = ecTaxReport('tax_report_104');
    expect(report).toBeDefined();
    expect(report).toMatchObject({
      name: { en_US: '104' },
      countryRef: 'base.ec',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(report?.columns).toEqual([
      {
        xmlid: 'tax_report_104_balance',
        name: { en_US: 'Balance', es_419: 'Saldo' },
        expressionLabel: 'balance',
        sequence: 20,
      },
    ]);
  });

  test('sequences follow the XML auto_sequence counter per report', () => {
    for (const report of EC_TAX_REPORTS) {
      expect(report.sequence).toBe(10);
      expect(report.columns[0]?.sequence).toBe(20);
      expect(report.lines[0]?.sequence).toBe(30);
      const sequences = report.lines.map((line) => line.sequence);
      expect(sequences).toEqual(sequences.map((_, i) => 30 + i * 10));
    }
  });

  test('lines are flat in document order with children_ids parents', () => {
    const report = ecTaxReport('tax_report_104');
    if (!report) throw new Error('missing report');
    const xmlids = new Set(report.lines.map((line) => line.xmlid));
    for (const line of report.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    const first = report.lines[0];
    expect(first?.parentXmlid).toBeNull();
    const line401 = report.lines.find((line) => line.xmlid === 'tax_report_line_104_401');
    expect(line401).toMatchObject({
      code: 'c401',
      parentXmlid: 'tax_report_line_parent_line_report_2',
      hierarchyLevel: 0,
      foldability: 'always_unfolded',
    });
    expect(ecReportChildren(report, 'tax_report_line_parent_line_report_2')).toContainEqual(
      expect.objectContaining({ xmlid: 'tax_report_line_104_401' }),
    );
  });

  test('every expression is a single tax_tags reference', () => {
    for (const report of EC_TAX_REPORTS) {
      for (const line of report.lines) {
        for (const expression of line.expressions) {
          expect(expression.engine).toBe('tax_tags');
          expect(expression.taxTags).toHaveLength(1);
          expect(expression.formula.replace(/^-+/, '')).toBe(expression.taxTags[0] ?? '');
        }
      }
    }
    const expression = ecTaxReport('tax_report_104')?.lines.find(
      (line) => line.xmlid === 'tax_report_line_104_401',
    )?.expressions[0];
    expect(expression).toMatchObject({
      label: 'balance',
      formula: '-401 (Reporte 104)',
      taxTags: ['401 (Reporte 104)'],
    });
  });

  test('report tag sets are recorded per report', () => {
    const report104 = ecTaxReport('tax_report_104');
    const report103 = ecTaxReport('tax_report_103');
    const report105 = ecTaxReport('tax_report_105');
    if (!report104 || !report103 || !report105) throw new Error('missing report');
    expect(ecReportTaxTagNames(report104)).toHaveLength(111);
    expect(ecReportTaxTagNames(report103)).toHaveLength(143);
    expect(ecReportTaxTagNames(report105)).toHaveLength(2);
  });

  test('an unknown report xmlid is undefined', () => {
    expect(ecTaxReport('tax_report_999')).toBeUndefined();
  });
});
