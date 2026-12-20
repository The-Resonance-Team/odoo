import { describe, expect, test } from 'bun:test';

import {
  KE_REPORT_COUNTS,
  KE_TAG_NAMES,
  KE_VAT_REPORT,
  KE_WH_REPORT,
  type KeReportExpression,
  type KeTaxReport,
} from '@odoo/addon-l10n-ke';

const line = (report: KeTaxReport, code: string) => {
  const found = report.lines.find((row) => row.code === code);
  if (!found) throw new Error(`missing report line ${code}`);
  return found;
};

const expression = (report: KeTaxReport, code: string, label: string): KeReportExpression => {
  const found = line(report, code).expressions.find((row) => row.label === label);
  if (!found) throw new Error(`missing expression ${code}.${label}`);
  return found;
};

describe('Kenya VAT return (l10n_ke/data/account_tax_report_data.xml)', () => {
  test('pins the report header and counts', () => {
    expect(KE_REPORT_COUNTS).toEqual({
      vatColumns: 2,
      vatLines: 26,
      vatExpressions: 38,
      withholdingColumns: 1,
      withholdingLines: 6,
      withholdingExpressions: 4,
    });
    expect(KE_VAT_REPORT).toMatchObject({
      xmlid: 'tax_report_ke',
      name: 'Tax Report',
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.ke',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(KE_VAT_REPORT.columns).toEqual([
      { xmlid: 'tax_report_base_column', name: 'Base', expressionLabel: 'base' },
      { xmlid: 'tax_report_tax_column', name: 'VAT', expressionLabel: 'tax' },
    ]);
  });

  test('has one unique box code per line in document order', () => {
    const codes = KE_VAT_REPORT.lines.map((row) => row.code);
    expect(codes).toEqual(Array.from({ length: 26 }, (_, index) => `box_${index + 1}`));
    expect(new Set(codes).size).toBe(26);
  });

  test('keeps the tax-tag formulas verbatim', () => {
    expect(expression(KE_VAT_REPORT, 'box_1', 'base').formula).toBe('-16% Sales Base');
    expect(expression(KE_VAT_REPORT, 'box_1', 'tax').formula).toBe('-16% Sales Tax');
    expect(expression(KE_VAT_REPORT, 'box_8', 'base').formula).toBe('8% purchases Base');
    expect(expression(KE_VAT_REPORT, 'box_20', 'base').formula).toBe('WH base');
    expect(expression(KE_VAT_REPORT, 'box_20', 'tax').formula).toBe('WH Sales');
  });

  test('keeps the aggregation formulas verbatim', () => {
    expect(expression(KE_VAT_REPORT, 'box_5', 'base').formula).toBe(
      'box_1.base + box_2.base + box_3.base + box_4.base',
    );
    expect(expression(KE_VAT_REPORT, 'box_16', 'tax')).toMatchObject({
      engine: 'aggregation',
      formula: 'box_15.tax - (((box_1.tax + box_2.tax + box_3.base) / box_5.base) * box_15.tax)',
      subformula: 'ignore_zero_division',
    });
    expect(expression(KE_VAT_REPORT, 'box_26', 'tax').formula).toBe(
      'box_22.tax - box_23.tax - box_24.tax + box_25.tax',
    );
  });

  test('models the carry-over line and its target', () => {
    const applied = expression(KE_VAT_REPORT, 'box_19', '_applied_carryover_tax');
    expect(applied).toMatchObject({
      engine: 'external',
      formula: 'most_recent',
      dateScope: 'previous_return_period',
    });
    expect(expression(KE_VAT_REPORT, 'box_19', 'tax').formula).toBe(
      '-box_19._applied_carryover_tax',
    );
    const carryover = KE_VAT_REPORT.lines
      .find((row) => row.code === 'box_26')
      ?.expressions.find((row) => row.label === '_carryover_tax');
    expect(carryover).toMatchObject({
      engine: 'aggregation',
      formula: 'box_26.tax',
      carryoverTarget: 'box_19._applied_carryover_tax',
      subformula: 'if_below(RON(0))',
    });
  });

  test('every tax-tag formula names a tag of the tax bundle', () => {
    const tags = new Set(KE_TAG_NAMES);
    for (const report of [KE_VAT_REPORT, KE_WH_REPORT]) {
      for (const row of report.lines) {
        for (const expr of row.expressions) {
          if (expr.engine !== 'tax_tags') continue;
          expect(tags.has(expr.formula.trim().replace(/^-/, ''))).toBe(true);
        }
      }
    }
  });

  test('every aggregation term names a line of the same report', () => {
    for (const report of [KE_VAT_REPORT, KE_WH_REPORT]) {
      const codes = new Set(report.lines.map((row) => row.code));
      for (const row of report.lines) {
        for (const expr of row.expressions) {
          if (expr.engine !== 'aggregation') continue;
          for (const match of expr.formula.matchAll(/\bbox_\d+\./g)) {
            expect(codes.has(match[0].slice(0, -1))).toBe(true);
          }
        }
      }
    }
  });
});

describe('Kenya withholding VAT report (l10n_ke/data/account_wh_tax_report_data.xml)', () => {
  test('keeps the two month groups and their children', () => {
    expect(KE_WH_REPORT).toMatchObject({
      xmlid: 'wh_tax_report_ke',
      name: 'WH Report',
      countryRef: 'base.ke',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(KE_WH_REPORT.columns).toEqual([
      { xmlid: 'wh_tax_report_base_column', name: 'Balance', expressionLabel: 'balance' },
    ]);
    expect(
      KE_WH_REPORT.lines.map((row) => [row.code, row.parentXmlid, row.aggregationFormula]),
    ).toEqual([
      [null, null, '-ke_total_wh_vat_selected_month.balance'],
      ['ke_total_purchases_selected_month', 'wh_tax_report_ke_to_be_paid_selected_month', null],
      ['ke_total_wh_vat_selected_month', 'wh_tax_report_ke_to_be_paid_selected_month', null],
      [null, null, '-ke_total_wh_vat_next_month.balance'],
      ['ke_total_purchases_next_month', 'wh_tax_report_ke_to_be_paid_next_month', null],
      ['ke_total_wh_vat_next_month', 'wh_tax_report_ke_to_be_paid_next_month', null],
    ]);
    expect(KE_WH_REPORT.lines.slice(0, 2).map((row) => row.hierarchyLevel)).toEqual([0, null]);
  });

  test('the selected-month children read the previous return period', () => {
    expect(expression(KE_WH_REPORT, 'ke_total_purchases_selected_month', 'balance')).toMatchObject({
      engine: 'tax_tags',
      formula: 'WH base',
      dateScope: 'previous_return_period',
    });
    expect(expression(KE_WH_REPORT, 'ke_total_wh_vat_selected_month', 'balance')).toMatchObject({
      formula: 'WH 2%',
      dateScope: 'previous_return_period',
    });
    expect(
      expression(KE_WH_REPORT, 'ke_total_purchases_next_month', 'balance').dateScope,
    ).toBeNull();
  });
});
