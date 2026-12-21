import { describe, expect, test } from 'bun:test';

import {
  DO_ACCOUNT_TAGS,
  DO_TAX_REPORT,
  DO_TAX_REPORT_COLUMNS,
  DO_TAX_REPORT_LINES,
  doReportAggregationCodes,
  doReportLineByCode,
  doReportTaxTagNames,
  flattenDoReportLines,
} from '@odoo/addon-l10n-do';

describe('DO IT-1 tax report structure (account_tax_report_data.xml)', () => {
  test('one report, one balance column, 25 lines and 18 expressions', () => {
    expect(DO_TAX_REPORT.xmlid).toBe('tax_report');
    expect(DO_TAX_REPORT.name).toEqual({ en_US: 'Tax Report' });
    expect(DO_TAX_REPORT.rootReportXmlid).toBe('account.generic_tax_report');
    expect(DO_TAX_REPORT.countryXmlid).toBe('base.do');
    expect(DO_TAX_REPORT.allowForeignVat).toBe(true);
    expect(DO_TAX_REPORT.availabilityCondition).toBe('country');
    expect(DO_TAX_REPORT.sequence).toBe(10);
    expect(DO_TAX_REPORT_COLUMNS).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', es_419: 'Balanza' },
        expressionLabel: 'balance',
      },
    ]);
    expect(flattenDoReportLines()).toHaveLength(25);
    expect(flattenDoReportLines().reduce((n, line) => n + line.expressions.length, 0)).toBe(18);
  });

  test('the auto_sequence counter is contiguous over report, column and lines', () => {
    expect(DO_TAX_REPORT_LINES.map((l) => l.sequence)).toEqual([30, 160, 250]);
    expect(flattenDoReportLines().map((l) => l.sequence)).toEqual(
      Array.from({ length: 25 }, (_, i) => 30 + i * 10),
    );
  });

  test('the settlement tree keeps Odoo formulas verbatim', () => {
    const total = doReportLineByCode('IIA_UNTAXED')!;
    expect(total.aggregationFormula).toBe(
      'II_A_2.balance + II_A_3.balance + II_A_4.balance + II_A_5.balance + II_A_6.balance + II_A_7.balance + II_A_8.balance',
    );
    expect(total.children.map((c) => c.code)).toEqual([
      'II_A_2',
      'II_A_3',
      'II_A_4',
      'II_A_5',
      'II_A_6',
      'II_A_7',
      'II_A_8',
    ]);
    expect(doReportLineByCode('III_16')!.expressions[0]!.formula).toBe('-tax.18%');
    const a39 = doReportLineByCode('A39')!;
    expect(a39.name).toEqual({
      en_US: 'A.39 Services Subject to Withholding Individuals = Individuals and Entity',
      es_419: 'A.39 Servicios Sujetos a Retención Personas = Físicas y Entidad',
    });
    expect(a39.expressions[0]!.formula).toBe('A.39');
  });

  test('every aggregation formula names an existing line code', () => {
    const codes = new Set(
      flattenDoReportLines()
        .map((l) => l.code)
        .filter(Boolean),
    );
    for (const line of flattenDoReportLines()) {
      if (!line.aggregationFormula) continue;
      for (const code of doReportAggregationCodes(line.aggregationFormula)) {
        expect(codes.has(code)).toBe(true);
      }
    }
  });

  test('the 18 tax_tags expressions read 18 distinct tag names', () => {
    const tags = doReportTaxTagNames();
    expect(tags).toHaveLength(18);
    expect(new Set(tags).size).toBe(18);
    expect(tags).toContain('base.18%');
    expect(tags).toContain('tax.paid.purchase');
    expect(tags).toContain('A.39');
    expect(tags).toContain('A.50');
  });

  test('l10n_do adds the two 606 purchase tags', () => {
    expect(DO_ACCOUNT_TAGS).toEqual([
      {
        xmlid: 'tag_tax_cost_purchase',
        name: 'tax.cost.purchase',
        applicability: 'taxes',
        countryCode: 'DO',
      },
      {
        xmlid: 'tag_tax_isr_purchase',
        name: 'tax.isr.purchase',
        applicability: 'taxes',
        countryCode: 'DO',
      },
    ]);
  });
});
