import { describe, expect, test } from 'bun:test';

import { NORWAY_TAG_NAMES, NORWAY_TAX_REPORT } from '@odoo/addon-l10n-no';

describe('Norway tax report structure (account_tax_report_data.xml)', () => {
  test('pins the report header and its single balance column', () => {
    expect(NORWAY_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'Tax Report', nb_NO: 'Skattemelding' },
      countryRef: 'base.no',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(NORWAY_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', nb_NO: 'Balansere' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
  });

  test('pins the Odoo record counts', () => {
    expect(NORWAY_TAX_REPORT.lines.length).toBe(48);
    expect(NORWAY_TAX_REPORT.lines.reduce((n, line) => n + line.expressions.length, 0)).toBe(40);
    expect(NORWAY_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).length).toBe(8);
  });

  test('sequences are the auto_sequence counter: report 10, column 20, lines 30-500', () => {
    const sequences = NORWAY_TAX_REPORT.lines.map((line) => line.sequence);
    expect(sequences).toEqual(Array.from({ length: 48 }, (_, index) => 30 + index * 10));
  });

  test('parents exist and appear before their children; codes are unique', () => {
    const seen = new Set<string>();
    const codes = new Set<string>();
    for (const line of NORWAY_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(seen.has(line.parentXmlid)).toBe(true);
      seen.add(line.xmlid);
      if (line.code !== null) {
        expect(codes.has(line.code)).toBe(false);
        codes.add(line.code);
      }
    }
  });

  test('foldability follows _compute_foldability', () => {
    const never = NORWAY_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded');
    expect(never.map((line) => line.xmlid)).toEqual(['tax_report_line_to_be_paid']);
    for (const line of NORWAY_TAX_REPORT.lines) {
      expect(line.foldability).not.toBe('foldable');
    }
  });

  test('every tax-tag formula names a tag of the tax bundle', () => {
    for (const line of NORWAY_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        for (const tag of expression.references.tags) {
          expect(NORWAY_TAG_NAMES).toContain(tag);
        }
      }
    }
  });

  test('the aggregation reads existing line codes and the exact SUM formula', () => {
    const sumLine = NORWAY_TAX_REPORT.lines.find(
      (line) => line.xmlid === 'tax_report_line_to_be_paid',
    );
    expect(sumLine?.code).toBe('SUM');
    const codes = new Set(NORWAY_TAX_REPORT.lines.map((line) => line.code).filter(Boolean));
    for (const line of NORWAY_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
      }
    }
    expect(sumLine?.expressions[0]?.formula).toBe(
      'TAX_3.balance+TAX_31.balance+TAX_32.balance+TAX_33.balance+TAX_81.balance+TAX_82.balance+TAX_83.balance+TAX_84.balance+TAX_86.balance+TAX_87.balance+TAX_88.balance+TAX_89.balance+TAX_91.balance+TAX_92.balance-TAX_1.balance-TAX_11.balance-TAX_12.balance-TAX_13.balance-TAX_14.balance-TAX_15.balance',
    );
  });

  test('expressions keep Odoo defaults when the XML sets nothing', () => {
    for (const line of NORWAY_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        expect(expression.label).toBe('balance');
        expect(expression.dateScope).toBe('strict_range');
        expect(expression.subformula).toBeNull();
        expect(expression.carryoverTarget).toBeNull();
        expect(['tax_tags', 'aggregation']).toContain(expression.engine);
      }
    }
  });
});
