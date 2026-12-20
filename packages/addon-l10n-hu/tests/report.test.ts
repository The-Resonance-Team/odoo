import { describe, expect, test } from 'bun:test';

import { HU_TAX_REPORT, huReportLineByCode } from '@odoo/addon-l10n-hu';

describe('HU tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 1 report, 1 column, 31 lines, 41 expressions', () => {
    expect(HU_TAX_REPORT.counts).toEqual({
      reports: 1,
      columns: 1,
      lines: 31,
      expressions: 41,
      taxTagExpressions: 39,
      aggregationExpressions: 2,
    });
    expect(HU_TAX_REPORT.lines).toHaveLength(31);
    expect(HU_TAX_REPORT.expressions).toHaveLength(41);
  });

  test('report header keeps the Odoo names and references', () => {
    expect(HU_TAX_REPORT.report).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'Tax Report', hu_HU: 'Adóbevallás' },
      rootReportXmlid: 'account.generic_tax_report',
      countryXmlid: 'base.hu',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(HU_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', hu_HU: 'Mérleg' },
        expressionLabel: 'balance',
      },
    ]);
  });

  test('auto_sequence numbers records depth-first: lines start at 30', () => {
    expect(HU_TAX_REPORT.lines[0]?.xmlid).toBe('tax_report_alap');
    expect(HU_TAX_REPORT.lines[0]?.sequence).toBe(30);
    expect(huReportLineByCode('VAT_PAY_27')?.sequence).toBe(600);
    expect(huReportLineByCode('VAT_PAY_27')?.expressions[0]?.sequence).toBe(610);
  });

  test('line tree: parents, children and codes', () => {
    const alap = huReportLineByCode('BASE_PAYABLE');
    expect(alap?.parentXmlid).toBe('tax_report_alap');
    expect(alap?.childXmlids).toHaveLength(8);
    expect(huReportLineByCode('BASE_RECOVERABLE')?.childXmlids).toHaveLength(10);
    expect(HU_TAX_REPORT.lines[0]?.code).toBeNull();
    expect(HU_TAX_REPORT.lines[0]?.aggregationFormula).toBe(
      'BASE_PAYABLE.balance + BASE_RECOVERABLE.balance',
    );
  });

  test('every parent, child and expression line reference resolves', () => {
    const byXmlid = new Map(HU_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
    const codes = HU_TAX_REPORT.lines.map((line) => line.code).filter((code) => code !== null);
    expect(new Set(codes).size).toBe(codes.length);
    for (const line of HU_TAX_REPORT.lines) {
      if (line.parentXmlid) expect(byXmlid.has(line.parentXmlid)).toBe(true);
      for (const child of line.childXmlids) expect(byXmlid.has(child)).toBe(true);
      for (const expression of line.expressions) {
        expect(expression.lineXmlid).toBe(line.xmlid);
      }
    }
    for (const expression of HU_TAX_REPORT.expressions) {
      expect(byXmlid.has(expression.lineXmlid)).toBe(true);
    }
  });

  test('the two aggregation expressions and their normalized formulas', () => {
    const eu = huReportLineByCode('BASE_PAY_INTRA');
    expect(eu?.expressions).toHaveLength(9);
    expect(eu?.expressions[0]).toMatchObject({
      xmlid: 'tax_report_alap_fiz_eu_tag',
      label: 'balance',
      engine: 'aggregation',
      formula:
        'BASE_PAY_INTRA.a60g + BASE_PAY_INTRA.a60b + BASE_PAY_INTRA.a60k + BASE_PAY_INTRA.a60r + BASE_PAY_INTRA.a60c + BASE_PAY_INTRA.a60v',
    });
    expect(eu?.foldability).toBe('never_unfolded');
    expect(huReportLineByCode('BASE_REC_INTRA')?.expressions[0]?.engine).toBe('aggregation');
    expect(
      HU_TAX_REPORT.expressions.filter((expression) => expression.engine === 'aggregation'),
    ).toHaveLength(2);
  });

  test('tax_tags expressions keep sign and tag name', () => {
    expect(huReportLineByCode('VAT_PAY_27')?.expressions[0]).toMatchObject({
      engine: 'tax_tags',
      formula: '-vat_pay_27',
    });
    expect(huReportLineByCode('BASE_PAY_EXPORTS')?.expressions[0]?.formula).toBe(
      '-base_pay_exports',
    );
    expect(huReportLineByCode('VAT_REC_COMPENSATION')?.expressions[0]?.formula).toBe(
      'vat_rec_compensation',
    );
    expect(
      HU_TAX_REPORT.expressions.every(
        (expression) => expression.engine === 'tax_tags' || expression.engine === 'aggregation',
      ),
    ).toBe(true);
  });
});
