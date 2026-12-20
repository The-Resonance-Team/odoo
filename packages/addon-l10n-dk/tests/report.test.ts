import { describe, expect, test } from 'bun:test';

import { DK_REPORT_COUNTS, DK_TAXES, DK_TAX_REPORT, DK_TAX_TAG_NAMES } from '../index';

describe('DK VAT report structure', () => {
  test('counts and header come from account_tax_report_data.xml', () => {
    expect(DK_REPORT_COUNTS).toEqual({
      report: 1,
      columns: 1,
      lines: 21,
      expressions: 17,
      taxTagNames: 17,
      aggregationLineCodes: 12,
    });
    expect(DK_TAX_REPORT.xmlid).toBe('account_tax_report_skat_dk');
    expect(DK_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', da_DK: 'Momsrapport' });
    expect(DK_TAX_REPORT.countryRef).toBe('base.dk');
    expect(DK_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(DK_TAX_REPORT.allowForeignVat).toBe(true);
    expect(DK_TAX_REPORT.availabilityCondition).toBe('country');
    expect(DK_TAX_REPORT.sequence).toBe(10);
  });

  test('the single balance column is auto-sequenced at 20', () => {
    expect(DK_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_skat_dk_balance',
        sequence: 20,
        name: { en_US: 'Balance', da_DK: 'Balance' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
  });

  test('the sales group aggregates its three child lines', () => {
    const line = DK_TAX_REPORT.lines.find((l) => l.code === 'DUE_VAT');
    expect(line?.xmlid).toBe('account_tax_report_line_sales_group');
    expect(line?.name).toEqual({ en_US: 'VAT due', da_DK: 'Skyldig moms' });
    expect(line?.sequence).toBe(30);
    expect(line?.hierarchyLevel).toBe(0);
    expect(line?.parentXmlid).toBeNull();
    expect(line?.foldability).toBe('always_unfolded');
    expect(line?.aggregationFormula).toBe(
      'DK_SALES_VAT.balance + REVERSE_CHARGE_MERCHANDISES_PURCHASED_OUT_DK.balance + REVERSE_CHARGE_SERVICES_PURCHASED_OUT_DK.balance',
    );
    expect(line?.aggregationLineCodes).toEqual([
      'DK_SALES_VAT',
      'REVERSE_CHARGE_MERCHANDISES_PURCHASED_OUT_DK',
      'REVERSE_CHARGE_SERVICES_PURCHASED_OUT_DK',
    ]);
  });

  test('a leaf tax-tag line keeps the verbatim formula and its tag reference', () => {
    const line = DK_TAX_REPORT.lines.find((l) => l.code === 'DK_SALES_VAT');
    expect(line?.xmlid).toBe('account_tax_report_line_sales_tax');
    expect(line?.parentXmlid).toBe('account_tax_report_line_sales_group');
    expect(line?.sequence).toBe(40);
    expect(line?.foldability).toBe('always_unfolded');
    expect(line?.aggregationFormula).toBeNull();
    expect(line?.expressions).toEqual([
      {
        xmlid: 'account_tax_report_line_sales_tax_tag',
        label: 'balance',
        engine: 'tax_tags',
        formula: '-UM',
        subformula: null,
        dateScope: 'strict_range',
        carryoverTarget: null,
        references: { tags: ['UM'], lineCodes: [], accountCodes: [] },
      },
    ]);
  });

  test('lines without a code keep null, and every aggregation target exists', () => {
    const additional = DK_TAX_REPORT.lines.find(
      (l) => l.xmlid === 'account_tax_report_line_additional_info',
    );
    expect(additional?.code).toBeNull();
    expect(additional?.parentXmlid).toBeNull();
    const codes = new Set(DK_TAX_REPORT.lines.map((l) => l.code));
    for (const line of DK_TAX_REPORT.lines) {
      for (const code of line.aggregationLineCodes) {
        expect(codes.has(code)).toBe(true);
      }
    }
  });

  test('six report tags are report-only, outside the tax bundle', () => {
    const reportTags = new Set(
      DK_TAX_REPORT.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)),
    );
    const taxTags = new Set(DK_TAX_TAG_NAMES);
    const reportOnly = [...reportTags].filter((tag) => !taxTags.has(tag)).sort();
    expect(reportOnly).toEqual(['CO2A', 'EA', 'KA', 'NOBA', 'OFA', 'VA']);
    // The tax bundle carries no tag outside the report.
    expect([...taxTags].filter((tag) => !reportTags.has(tag))).toEqual([]);
    expect(DK_TAXES.length).toBe(69);
  });
});
