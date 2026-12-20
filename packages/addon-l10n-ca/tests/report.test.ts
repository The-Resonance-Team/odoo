import { describe, expect, test } from 'bun:test';

import {
  CA_REPORT_COUNTS,
  CA_TAX_REPORTS,
  caAggregationLineCodes,
  caReport,
  caReportLines,
  caTaxTagNames,
} from '@odoo/addon-l10n-ca';

describe('l10n_ca tax report structure (data/tax_report.xml)', () => {
  test('pins the record counts', () => {
    expect(CA_REPORT_COUNTS).toEqual({
      reports: 5,
      columns: 6,
      lines: 67,
      expressions: 64,
      taxTagExpressions: 39,
      aggregationExpressions: 23,
      externalExpressions: 2,
      aggregationFormulaLines: 16,
      taxTagNames: 39,
    });
  });

  test('the five reports are GST/HST, PST BC, PST MB, QST and PST SK', () => {
    expect(CA_TAX_REPORTS.map((report) => report.xmlid)).toEqual([
      'l10n_ca_tr_gsthst',
      'l10n_ca_tr_pst_bc',
      'l10n_ca_tr_pst_mb',
      'l10n_ca_tr_qst',
      'l10n_ca_tr_pst_sk',
    ]);
    expect(CA_TAX_REPORTS.map((report) => report.sequence)).toEqual([10, 230, 360, 420, 580]);
    for (const report of CA_TAX_REPORTS) {
      expect(report.countryCode).toBe('CA');
      expect(report.rootReportXmlid).toBe('account.generic_tax_report');
      expect(report.allowForeignVat).toBe(true);
      expect(report.availabilityCondition).toBe('country');
    }
  });

  test('the GST/HST report header and first lines keep the auto sequence', () => {
    const gst = caReport('l10n_ca_tr_gsthst');
    if (!gst) throw new Error('missing GST/HST report');
    expect(gst.name).toEqual({ en_US: 'GST/HST Report', fr: 'Rapport de TPS/TVH' });
    expect(gst.columns).toEqual([
      {
        xmlid: 'l10n_ca_tr_gsthst_balance',
        name: { en_US: 'Balance' },
        expressionLabel: 'balance',
        sequence: 20,
      },
    ]);
    expect(gst.lines).toHaveLength(20);
    expect(gst.lines[0]).toMatchObject({
      xmlid: 'l10n_ca_tr_gsthst_90',
      code: 'Ca90',
      hierarchyLevel: 3,
      parentXmlid: null,
      sequence: 30,
      expressions: [
        {
          xmlid: 'l10n_ca_tr_gsthst_90_tag',
          label: 'balance',
          engine: 'tax_tags',
          formula: '-Ca90',
          subformula: null,
        },
      ],
    });
  });

  test('the QST report has two columns and reads both taxes', () => {
    const qst = caReport('l10n_ca_tr_qst');
    if (!qst) throw new Error('missing QST report');
    expect(qst.columns.map((column) => [column.expressionLabel, column.sequence])).toEqual([
      ['gsthst', 430],
      ['qst', 440],
    ]);
    const line = qst.lines.find((entry) => entry.xmlid === 'l10n_ca_tr_qst_103_203');
    expect(line?.expressions.map((expression) => [expression.label, expression.formula])).toEqual([
      ['gsthst', '-CaQc103'],
      ['qst', '-CaQc203'],
    ]);
  });

  test('nested children_ids lines keep their parent and document order', () => {
    const sk = caReport('l10n_ca_tr_pst_sk');
    if (!sk) throw new Error('missing SK report');
    const step = sk.lines.find((line) => line.xmlid === 'l10n_ca_tr_pst_sk_step_1');
    const child = sk.lines.find((line) => line.xmlid === 'l10n_ca_tr_pst_sk_1');
    expect(step).toMatchObject({
      code: 'CaSkStep1',
      hierarchyLevel: 0,
      parentXmlid: null,
      sequence: 610,
    });
    expect(child).toMatchObject({ parentXmlid: 'l10n_ca_tr_pst_sk_step_1', sequence: 620 });
    const stepIndex = sk.lines.findIndex((line) => line.xmlid === 'l10n_ca_tr_pst_sk_step_1');
    const childIndex = sk.lines.findIndex((line) => line.xmlid === 'l10n_ca_tr_pst_sk_1');
    expect(stepIndex).toBeLessThan(childIndex);
  });

  test('aggregation expressions keep their formula and subformula', () => {
    const sk = caReport('l10n_ca_tr_pst_sk');
    const line = sk?.lines.find((entry) => entry.xmlid === 'l10n_ca_tr_pst_sk_13');
    expect(line?.expressions).toEqual([
      {
        xmlid: 'l10n_ca_tr_pst_sk_13_overflow',
        label: 'overflow',
        engine: 'aggregation',
        formula: 'CaSk12.balance - CaSk11.balance',
        subformula: 'if_below(CAD(0))',
      },
      {
        xmlid: 'l10n_ca_tr_pst_sk_13_aggr',
        label: 'balance',
        engine: 'aggregation',
        formula: 'CaSk11.balance + CaSk13.overflow',
        subformula: null,
      },
    ]);
  });

  test('every tax tag name read by the tax_tags expressions', () => {
    expect(caTaxTagNames()).toEqual([
      'Ca103',
      'Ca104',
      'Ca106',
      'Ca107',
      'Ca110',
      'Ca111',
      'Ca205',
      'Ca405',
      'Ca90',
      'Ca91',
      'CaBcA',
      'CaBcB',
      'CaBcE',
      'CaBcF',
      'CaBcH',
      'CaBcI',
      'CaMb1',
      'CaMb3',
      'CaQc101',
      'CaQc103',
      'CaQc104',
      'CaQc106',
      'CaQc107',
      'CaQc111',
      'CaQc114',
      'CaQc115',
      'CaQc203',
      'CaQc204',
      'CaQc206',
      'CaQc207',
      'CaQc211',
      'CaQc214',
      'CaSk12',
      'CaSk2',
      'CaSk3',
      'CaSk4',
      'CaSk5',
      'CaSk8',
      'CaSk8Base',
    ]);
  });

  test('aggregation expressions reference report line codes', () => {
    const codes = caAggregationLineCodes();
    expect(codes).toHaveLength(51);
    expect(codes).toContain('Ca90');
    expect(codes).toContain('CaSk13');
    expect(codes).toContain('CaQc115');
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('unknown report xmlids return undefined and every line is reachable', () => {
    expect(caReport('l10n_ca_tr_missing')).toBeUndefined();
    expect(caReportLines()).toHaveLength(67);
  });
});
