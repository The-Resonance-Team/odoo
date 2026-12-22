import { describe, expect, test } from 'bun:test';

import {
  TZ_TAG_NAMES,
  TZ_TAX_REPORT,
  type TzReportExpression,
  type TzReportLine,
} from '@odoo/addon-l10n-tz-account';

const lines = TZ_TAX_REPORT.lines;
const expressions = lines.flatMap((line) => line.expressions);
const byCode = new Map(lines.map((line) => [line.code, line]));

function expressionLabelOf(line: TzReportLine, label: string): TzReportExpression | undefined {
  return line.expressions.find((expression) => expression.label === label);
}

describe('TZ tax report structure (account_tax_report_data.xml)', () => {
  test('header: one report, TZ country, generic tax report root, sequence 10', () => {
    expect(TZ_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_tz_account.tax_report',
      name: 'Tax Report',
      countryRef: 'base.tz',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(TZ_TAX_REPORT.columns).toHaveLength(3);
    expect(TZ_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30, 40]);
    expect(TZ_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual([
      'value',
      'rate',
      'amount',
    ]);
    expect(TZ_TAX_REPORT.columns.map((column) => column.name)).toEqual([
      'Value (Excluding VAT)',
      'VAT Rate',
      'VAT Amount',
    ]);
    // figure_type is the model default: the XML sets none.
    expect(TZ_TAX_REPORT.columns.every((column) => column.figureType === 'monetary')).toBe(true);
  });

  test('19 lines with the XML loader auto_sequence 50-230', () => {
    expect(lines).toHaveLength(19);
    expect(expressions).toHaveLength(30);
    expect(lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 19 }, (_, index) => 50 + index * 10),
    );
    expect(lines.map((line) => line.code)).toEqual([
      'tz_goods_or_services',
      'taxable_supplies',
      'capital_good_deferred_vat',
      'zero_rated_supplies',
      'exempt_supplies',
      'special_relief',
      'imported_services',
      'tz_total_output_tax',
      'tz_purchase',
      'exempt_purchases',
      'non_creditable_purchases',
      'capital_goods_deferred_vat_purchases',
      'imported_services_purchases',
      'taxable_supplies_purchases',
      'imports_taxable_supplies_purchases',
      'tz_total_input_tax',
      'total_vat_payable',
      'tz_credit_bought_forward',
      'tz_total_vat_due',
    ]);
  });

  test('hierarchy: 4 top-level lines at 0, their 15 children at 3', () => {
    const top = lines.filter((line) => line.parentXmlid === null);
    expect(top).toHaveLength(4);
    expect(top.every((line) => line.hierarchyLevel === 0)).toBe(true);
    const children = lines.filter((line) => line.parentXmlid !== null);
    expect(children).toHaveLength(15);
    expect(children.every((line) => line.hierarchyLevel === 3)).toBe(true);
    expect(
      children.filter((line) => line.parentXmlid?.endsWith('tax_report_purchase')),
    ).toHaveLength(8);
    expect(
      children.filter((line) => line.parentXmlid?.endsWith('tax_report_goods_or_services')),
    ).toHaveLength(7);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const foldability = new Map(lines.map((line) => [line.code, line.foldability]));
    expect(foldability.get('tz_goods_or_services')).toBe('always_unfolded');
    expect(foldability.get('tz_purchase')).toBe('always_unfolded');
    expect(foldability.get('capital_good_deferred_vat')).toBe('always_unfolded');
    expect(foldability.get('taxable_supplies')).toBe('never_unfolded');
    expect(foldability.get('tz_total_output_tax')).toBe('never_unfolded');
    expect(foldability.get('tz_credit_bought_forward')).toBe('never_unfolded');
    expect(foldability.get('tz_total_vat_due')).toBe('never_unfolded');
  });

  test('aggregation references resolve to existing lines and expression labels', () => {
    for (const line of lines) {
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) {
          const target = byCode.get(code);
          expect(target).toBeDefined();
        }
      }
    }
    expect(byCode.get('total_vat_payable')?.expressions[0]?.references.lineCodes).toEqual([
      'tz_total_output_tax',
      'tz_total_input_tax',
    ]);
    expect(byCode.get('tz_total_output_tax')?.expressions[0]?.references.lineCodes).toEqual([
      'taxable_supplies',
      'capital_good_deferred_vat',
      'zero_rated_supplies',
      'exempt_supplies',
      'special_relief',
      'imported_services',
    ]);
  });

  test('tax tag references: 17 distinct, 15 loaded by the tax bundle, 2 report-only', () => {
    const reportTags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(reportTags.size).toBe(17);
    const reportOnly = [...reportTags].filter((tag) => !TZ_TAG_NAMES.includes(tag)).sort();
    expect(reportOnly).toEqual(['05.base', '16.base']);
    const bundleOnly = TZ_TAG_NAMES.filter((tag) => !reportTags.has(tag));
    expect(bundleOnly).toEqual([]);
  });

  test('the repeated engine field keeps the last value, tax_tags', () => {
    const taxable = byCode.get('taxable_supplies');
    const amount = taxable ? expressionLabelOf(taxable, 'amount') : undefined;
    expect(amount).toMatchObject({ engine: 'tax_tags', formula: '03.tax' });
    expect(amount?.references.tags).toEqual(['03.tax']);
  });

  test('carryover chain: applied carryover is external, previous return period', () => {
    const credit = byCode.get('tz_credit_bought_forward');
    const applied = credit ? expressionLabelOf(credit, '_applied_carryover_amount') : undefined;
    expect(applied).toMatchObject({
      engine: 'external',
      formula: 'most_recent',
      dateScope: 'previous_return_period',
    });
    const due = byCode.get('tz_total_vat_due');
    const carryover = due ? expressionLabelOf(due, '_carryover_amount') : undefined;
    expect(carryover?.carryoverTarget).toBe('tz_credit_bought_forward._applied_carryover_amount');
    expect(carryover?.subformula).toBe('if_below(TSH(0))');
  });
});
