import { describe, expect, test } from 'bun:test';

import {
  IE_TAXES,
  IE_TAX_REPORT,
  IE_TAX_TAG_NAMES,
  ieReportAggregationLineCodes,
  ieReportExpression,
  ieReportLineByCode,
  ieReportTaxTagNames,
} from '@odoo/addon-l10n-ie';

describe('IE tax report structure (tax_report-ie.xml)', () => {
  test('record counts', () => {
    expect(IE_TAX_REPORT.counts).toEqual({
      reports: 1,
      columns: 1,
      lines: 9,
      expressions: 11,
      taxTagExpressions: 8,
      aggregationExpressions: 3,
    });
  });

  test('the report header is the generic tax report for IE', () => {
    expect(IE_TAX_REPORT.report).toEqual({
      xmlid: 'l10n_ie_tr',
      name: { en_US: 'Tax Report' },
      rootReportXmlid: 'account.generic_tax_report',
      countryXmlid: 'base.ie',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: null,
    });
    expect(IE_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'l10n_ie_tr_balance',
        sequence: null,
        name: { en_US: 'Balance' },
        expressionLabel: 'balance',
      },
    ]);
  });

  test('nine lines, all top level with no XML sequence', () => {
    expect(IE_TAX_REPORT.lines.map((line) => line.xmlid)).toEqual([
      'l10n_ie_tr_T1',
      'l10n_ie_tr_T2',
      'l10n_ie_tr_T3',
      'l10n_ie_tr_T4',
      'l10n_ie_tr_E1',
      'l10n_ie_tr_E2',
      'l10n_ie_tr_ES1',
      'l10n_ie_tr_ES2',
      'l10n_ie_tr_PA1',
    ]);
    expect(IE_TAX_REPORT.lines.every((line) => line.parentXmlid === null)).toBe(true);
    expect(IE_TAX_REPORT.lines.every((line) => line.hierarchyLevel === 1)).toBe(true);
    expect(IE_TAX_REPORT.lines.every((line) => line.sequence === null)).toBe(true);
    expect(IE_TAX_REPORT.lines.every((line) => line.childXmlids.length === 0)).toBe(true);
  });

  test('T1/T2 are tax-tag lines while T3/T4 aggregate and get no code', () => {
    expect(ieReportLineByCode('l10n_ie_tr_T1')?.name).toEqual({ en_US: 'T1: VAT on Sales' });
    expect(ieReportLineByCode('l10n_ie_tr_T1')?.foldability).toBe('always_unfolded');
    expect(ieReportLineByCode('l10n_ie_tr_T3')).toBeUndefined();
    const t3 = IE_TAX_REPORT.lines.find((line) => line.xmlid === 'l10n_ie_tr_T3');
    expect(t3?.code).toBeNull();
    expect(t3?.foldability).toBe('never_unfolded');
    expect(t3?.expressions[0]).toMatchObject({
      xmlid: 'l10n_ie_tr_T3_aggregation',
      engine: 'aggregation',
      formula: 'l10n_ie_tr_T1.balance - l10n_ie_tr_T2.balance',
      subformula: 'if_above(EUR(0))',
      references: { taxTags: [], lineCodes: ['l10n_ie_tr_T1', 'l10n_ie_tr_T2'] },
    });
  });

  test('E1 combines its goods and triangular tax-tag expressions', () => {
    const e1 = IE_TAX_REPORT.lines.find((line) => line.xmlid === 'l10n_ie_tr_E1');
    expect(e1?.foldability).toBe('never_unfolded');
    expect(
      e1?.expressions.map((expression) => [
        expression.label,
        expression.engine,
        expression.formula,
      ]),
    ).toEqual([
      ['balance', 'aggregation', 'l10n_ie_tr_E1.goods + l10n_ie_tr_E1.triangular'],
      ['goods', 'tax_tags', '-E1'],
      ['triangular', 'tax_tags', '-ET1'],
    ]);
    expect(ieReportExpression('l10n_ie_tr_E1_triangular_tag')?.references.taxTags).toEqual(['ET1']);
  });

  test('the report tax tags are exactly the tags the tax bundle creates', () => {
    expect([...ieReportTaxTagNames()].sort()).toEqual([...IE_TAX_TAG_NAMES].sort());
    expect(ieReportTaxTagNames()).toEqual(['T1', 'T2', 'E1', 'ET1', 'E2', 'ES1', 'ES2', 'PA1']);
    const bundleTags = new Set(
      IE_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    for (const name of ieReportTaxTagNames()) expect(bundleTags.has(name)).toBe(true);
  });

  test('every aggregation line code is a report line', () => {
    expect(ieReportAggregationLineCodes()).toEqual([
      'l10n_ie_tr_T1',
      'l10n_ie_tr_T2',
      'l10n_ie_tr_E1',
    ]);
    const codes = new Set(IE_TAX_REPORT.lines.map((line) => line.code).filter(Boolean));
    for (const code of ieReportAggregationLineCodes()) expect(codes.has(code)).toBe(true);
  });
});
