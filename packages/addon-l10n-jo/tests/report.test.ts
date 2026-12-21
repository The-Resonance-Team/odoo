import { describe, expect, test } from 'bun:test';

import { JO_TAX_REPORT, JO_TAXES } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_jo/data/account_tax_report_data.xml
// at commit 67611077d3ee. Expected values transcribed from that XML.

const lines = JO_TAX_REPORT.lines;
const lineByXmlid = new Map(lines.map((line) => [line.xmlid, line]));
const lineByCode = new Map(
  lines.flatMap((line) => (line.code === null ? [] : [[line.code, line] as const])),
);
const expressions = lines.flatMap((line) => line.expressions);
const expressionByXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));

describe('JO GST return structure', () => {
  test('transcribes the report header', () => {
    expect(JO_TAX_REPORT.xmlid).toBe('tax_report_vat_return');
    expect(JO_TAX_REPORT.name).toEqual({
      en_US: 'GST Return',
      ar_001: 'إقرار ضريبة السلع والخدمات',
    });
    expect(JO_TAX_REPORT.countryRef).toBe('base.jo');
    expect(JO_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(JO_TAX_REPORT.allowForeignVat).toBe(true);
    expect(JO_TAX_REPORT.availabilityCondition).toBe('country');
    // The XML root has no auto_sequence, so the loader assigns none.
    expect(JO_TAX_REPORT.sequence).toBe(0);
  });

  test('transcribes the two columns with Odoo defaults', () => {
    expect(JO_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_vat_return_base',
        sequence: 0,
        name: { en_US: 'Value', ar_001: 'القيمة' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'tax_report_vat_return_tax',
        sequence: 0,
        name: { en_US: 'GST Amount', ar_001: 'مبلغ ضريبة السلع والخدمات' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('pins the line and expression counts', () => {
    expect(lines).toHaveLength(41);
    expect(expressions).toHaveLength(58);
    expect(lines.filter((line) => line.code !== null)).toHaveLength(34);
    expect(new Set(lines.map((line) => line.xmlid)).size).toBe(lines.length);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(
      expressions.length,
    );
  });

  test('keeps the report line codes unique', () => {
    const codes = lines.flatMap((line) => (line.code === null ? [] : [line.code]));
    expect(codes).toHaveLength(34);
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('resolves every aggregation reference to a report line code', () => {
    const missing = expressions.flatMap((expression) =>
      expression.references.lineCodes
        .filter((code) => !lineByCode.has(code))
        .map((code) => `${expression.xmlid}->${code}`),
    );
    expect(missing).toEqual([]);
    expect(expressions.filter((e) => e.engine === 'aggregation')).toHaveLength(15);
  });

  test('keeps every tax tag reference, including the four report-only tags', () => {
    const taxTags = new Set(
      JO_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    const reportTags = [...new Set(expressions.flatMap((e) => e.references.tags))];
    expect(reportTags).toHaveLength(42);
    expect(reportTags.filter((tag) => !taxTags.has(tag)).sort()).toEqual([
      '12_t',
      '13_t',
      '16_t',
      '17_t',
    ]);
    expect(expressions.filter((e) => e.engine === 'tax_tags')).toHaveLength(42);
  });

  test('computes foldability like Odoo', () => {
    // Explicit XML values win, even when the line has children.
    expect(lineByCode.get('jo_2')?.foldability).toBe('foldable');
    expect(lineByCode.get('jo_3')?.foldability).toBe('foldable');
    expect(lineByCode.get('jo_6')?.foldability).toBe('foldable');
    expect(lineByXmlid.get('tax_report_vat_adjustments_title')?.foldability).toBe('foldable');
    // Tax-tag leaves have no aggregation/external expression.
    expect(lineByCode.get('jo_2a')?.foldability).toBe('always_unfolded');
    expect(lineByXmlid.get('tax_report_vat_purchase_section')?.foldability).toBe('always_unfolded');
    // Aggregation (and external) lines are never unfolded.
    expect(lineByCode.get('jo_1')?.foldability).toBe('never_unfolded');
    expect(lineByXmlid.get('tax_report_vat_total_purchases')?.foldability).toBe('never_unfolded');
    expect(lineByXmlid.get('tax_report_vat_total_sales')?.foldability).toBe('never_unfolded');
    expect(lineByCode.get('jo_18')?.foldability).toBe('never_unfolded');
    expect(lines.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(31);
    expect(lines.filter((line) => line.foldability === 'never_unfolded')).toHaveLength(6);
  });

  test('computes hierarchy levels like Odoo', () => {
    expect(lineByXmlid.get('tax_report_vat_purchase_section')?.hierarchyLevel).toBe(0);
    expect(lineByXmlid.get('tax_report_vat_total_sales')?.hierarchyLevel).toBe(1);
    expect(lineByCode.get('jo_2')?.hierarchyLevel).toBe(1);
    expect(lineByCode.get('jo_2a')?.hierarchyLevel).toBe(3);
    expect(lineByCode.get('jo_12')?.hierarchyLevel).toBe(3);
    expect(lineByCode.get('jo_18')?.hierarchyLevel).toBe(1);
  });

  test('keeps the parent links of nested lines', () => {
    expect(lineByCode.get('jo_2')?.parentXmlid).toBeNull();
    expect(lineByCode.get('jo_2a')?.parentXmlid).toBe('tax_report_vat_purchase_domestic');
    expect(lineByCode.get('jo_3a')?.parentXmlid).toBe('tax_report_vat_import_base');
    expect(lineByCode.get('jo_12')?.parentXmlid).toBe('tax_report_vat_adjustments_title');
    expect(lineByXmlid.get('tax_report_vat_purchase_section')?.parentXmlid).toBeNull();
  });

  test('keeps signed tax-tag formulas and their unsigned tag name', () => {
    const base = expressionByXmlid.get('tax_report_vat_sales_base_sixteen_tag');
    expect(base?.formula).toBe('-6a_b');
    expect(base?.references.tags).toEqual(['6a_b']);
    const exported = expressionByXmlid.get('tax_report_vat_sales_exported_base_tag');
    expect(exported?.formula).toBe('-8_b');
    expect(exported?.references.tags).toEqual(['8_b']);
  });

  test('normalizes a multi-line aggregation formula without changing its terms', () => {
    const expression = expressionByXmlid.get('tax_report_vat_domestic_purchase_base_aggregation');
    expect(expression?.formula).toBe(
      'jo_2a.base + jo_2b.base + jo_2c.base + jo_2d.base + jo_2e.base + jo_2f.base',
    );
    expect(expression?.references.lineCodes).toEqual([
      'jo_2a',
      'jo_2b',
      'jo_2c',
      'jo_2d',
      'jo_2e',
      'jo_2f',
    ]);
  });

  test('keeps the payable/claimable subformulas', () => {
    const payable = lineByXmlid.get('tax_report_vat_payable_amount')?.expressions[0];
    expect(payable?.subformula).toBe('if_above(JOD(0))');
    expect(payable?.references.lineCodes).toEqual([
      'jo_1',
      'jo_6',
      'jo_11',
      'jo_13',
      'jo_2',
      'jo_3',
      'jo_12',
    ]);
    const claimable = lineByXmlid.get('tax_report_vat_claimable_amount')?.expressions[0];
    expect(claimable?.subformula).toBe('if_below(JOD(0))');
  });

  test('keeps the carryover chain', () => {
    const external = expressionByXmlid.get('tax_report_vat_credit_previous_period_tax_carryover');
    expect(external?.engine).toBe('external');
    expect(external?.label).toBe('_applied_carryover_tax');
    expect(external?.formula).toBe('most_recent');
    expect(external?.dateScope).toBe('previous_return_period');
    const carry = expressionByXmlid.get('tax_report_credit_next_period_carryover_tax_tag');
    expect(carry?.carryoverTarget).toBe('jo_1._applied_carryover_tax');
    const cleared = expressionByXmlid.get('tax_report_credit_next_period_tax_tag');
    expect(cleared?.carryoverTarget).toBeNull();
  });
});
