import { describe, expect, test } from 'bun:test';

import { TH_REPORT_COUNTS, TH_TAX_REPORT, thReportLineByCode } from '../index';

describe('TH P.P. 30 VAT report structure', () => {
  test('the report header matches the XML record', () => {
    expect(TH_TAX_REPORT.xmlid).toBe('tax_report');
    expect(TH_TAX_REPORT.name).toEqual({ en_US: 'P.P. 30 - VAT Report', th_TH: 'รายงานภาษี' });
    expect(TH_TAX_REPORT.countryCode).toBe('TH');
    expect(TH_TAX_REPORT.rootReportXmlid).toBe('account.generic_tax_report');
    expect(TH_TAX_REPORT.allowForeignVat).toBe(true);
    expect(TH_TAX_REPORT.availabilityCondition).toBe('country');
    expect(TH_TAX_REPORT.columns).toEqual([
      { name: { en_US: 'Balance', th_TH: 'ยอดคงเหลือ' }, expressionLabel: 'balance' },
    ]);
  });

  test('the line and expression counts match the XML', () => {
    expect(TH_TAX_REPORT.lines).toHaveLength(TH_REPORT_COUNTS.lines);
    expect(TH_TAX_REPORT.lines).toHaveLength(16);
    expect(TH_TAX_REPORT.lines.reduce((n, line) => n + line.expressions.length, 0)).toBe(
      TH_REPORT_COUNTS.expressions,
    );
  });

  test('the hierarchy is four sections with their children', () => {
    const roots = TH_TAX_REPORT.lines.filter((line) => line.parentXmlid === null);
    expect(roots.map((line) => line.xmlid)).toEqual([
      'tax_report_out_tax_title',
      'tax_report_input_tax_title',
      'tax_report_vat',
      'tax_report_net_vat',
    ]);
    const children = TH_TAX_REPORT.lines.filter(
      (line) => line.parentXmlid === 'tax_report_out_tax_title',
    );
    expect(children.map((line) => line.code)).toEqual([
      'OUTPUTTAX_SALEAMOUNT',
      'OUTPUTTAX_SALE_ZERO',
      'OUTPUTTAX_EXEMPTED',
      'OUTPUTTAX_TAXABLESALE',
      'OUTPUTTAX_TAX',
    ]);
  });

  test('codes are unique and every aggregation reference resolves', () => {
    const codes = TH_TAX_REPORT.lines
      .map((line) => line.code)
      .filter((code): code is string => code !== null);
    expect(new Set(codes).size).toBe(codes.length);
    const codeSet = new Set(codes);
    for (const line of TH_TAX_REPORT.lines) {
      const formulas = [
        ...(line.aggregationFormula ? [line.aggregationFormula] : []),
        ...line.expressions.filter((e) => e.engine === 'aggregation').map((e) => e.formula),
      ];
      for (const formula of formulas) {
        for (const match of formula.matchAll(/([A-Z0-9_]+)\./g)) {
          expect(codeSet.has(match[1] as string)).toBe(true);
        }
      }
    }
  });

  test('the key formulas are verbatim', () => {
    expect(thReportLineByCode('8_TAX_PAYABLE')?.expressions[0]).toEqual({
      label: 'balance',
      engine: 'aggregation',
      formula: 'OUTPUTTAX_TAX.balance - INPUTTAX_TAX.balance',
      subformula: 'if_above(THB(0))',
    });
    expect(thReportLineByCode('10_EXCESS_CARRIED_FORWARD')?.expressions).toEqual([
      {
        label: '_applied_carryover_balance',
        engine: 'external',
        formula: 'most_recent',
        dateScope: 'previous_return_period',
      },
      { label: 'tag', engine: 'tax_tags', formula: 'PP30_tax_excess' },
      {
        label: 'balance',
        engine: 'aggregation',
        formula:
          '10_EXCESS_CARRIED_FORWARD._applied_carryover_balance + 10_EXCESS_CARRIED_FORWARD.tag',
      },
    ]);
    expect(thReportLineByCode('12_NET_VAT_EXCESS')?.expressions[3]).toEqual({
      label: '_carryover_balance',
      engine: 'aggregation',
      formula: '12_NET_VAT_EXCESS.balance',
      carryoverTarget: '10_EXCESS_CARRIED_FORWARD._applied_carryover_balance',
    });
    expect(thReportLineByCode('OUTPUTTAX_TAXABLESALE')?.aggregationFormula).toBe(
      'OUTPUTTAX_SALEAMOUNT.balance-(OUTPUTTAX_SALE_ZERO.balance+OUTPUTTAX_EXEMPTED.balance)',
    );
  });
});
