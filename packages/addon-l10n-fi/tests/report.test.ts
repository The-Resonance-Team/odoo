import { describe, expect, test } from 'bun:test';

import {
  FI_TAXES,
  FI_TAX_REPORT,
  FI_TAX_TAG_NAMES,
  fiReportLineByCode,
  fiReportMissingTags,
  fiReportTagNames,
  type FiReportLine,
} from '@odoo/addon-l10n-fi';

const linesByCode = new Map<string, FiReportLine>(
  FI_TAX_REPORT.lines.flatMap((line) => (line.code ? [[line.code, line] as const] : [])),
);

describe('Finnish VAT report header', () => {
  test('maps the report record', () => {
    expect(FI_TAX_REPORT.xmlid).toBe('vat_report');
    expect(FI_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fi_FI: 'ALV-raportti' });
    expect(FI_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(FI_TAX_REPORT.countryRef).toBe('base.fi');
    expect(FI_TAX_REPORT.sequence).toBe(10);
    expect(FI_TAX_REPORT.allowForeignVat).toBe(true);
    expect(FI_TAX_REPORT.availabilityCondition).toBe('country');
  });

  test('maps the single balance column', () => {
    expect(FI_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'vat_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', fi_FI: 'Saldo' },
        expressionLabel: 'balance',
      },
    ]);
  });
});

describe('Finnish VAT report lines', () => {
  test('pins the line count and the auto_sequence values', () => {
    expect(FI_TAX_REPORT.lines).toHaveLength(23);
    expect(FI_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(16);
    expect(FI_TAX_REPORT.lines.map((line) => line.sequence)).toEqual([
      30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220,
      230, 240, 250,
    ]);
  });

  test('reproduces hierarchy_level from parent links', () => {
    expect(fiReportLineByCode('domestic_sales')?.hierarchyLevel).toBe(1);
    expect(fiReportLineByCode('sale_25_5_and_24')?.hierarchyLevel).toBe(3);
    expect(fiReportLineByCode('sale_25_5')?.hierarchyLevel).toBe(5);
    expect(fiReportLineByCode('sale_10')?.hierarchyLevel).toBe(3);
  });

  test('reproduces foldability, explicit values first', () => {
    expect(fiReportLineByCode('domestic_sales')?.foldability).toBe('always_unfolded');
    expect(fiReportLineByCode('sale_25_5_and_24')?.foldability).toBe('foldable');
    expect(fiReportLineByCode('sale_14_and_13_5')?.foldability).toBe('foldable');
    expect(fiReportLineByCode('sale_25_5')?.foldability).toBe('always_unfolded');
    expect(fiReportLineByCode('payable_refundable_tax')?.foldability).toBe('never_unfolded');
    expect(fiReportLineByCode('base_goods_eu')?.foldability).toBe('never_unfolded');
  });

  test('keeps the parent of each nested line', () => {
    expect(fiReportLineByCode('sale_25_5')?.parentXmlid).toBe('tax_report_sales_25_5_and_24');
    expect(fiReportLineByCode('sale_25_5_and_24')?.parentXmlid).toBe('tax_report_sales_title');
    expect(fiReportLineByCode('domestic_sales')?.parentXmlid).toBeNull();
  });
});

describe('Finnish VAT report expressions', () => {
  test('pins explicit and shortcut expression counts', () => {
    const expressions = FI_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(expressions).toHaveLength(25);
    expect(expressions.filter((e) => e.xmlid !== null)).toHaveLength(21);
    expect(expressions.filter((e) => e.xmlid === null)).toHaveLength(4);
  });

  test('maps a tax_tags leaf verbatim', () => {
    expect(fiReportLineByCode('sale_25_5')?.expressions).toEqual([
      {
        xmlid: 'tax_report_sales_25_5_tag',
        label: 'balance',
        engine: 'tax_tags',
        formula: '-fi_320',
        subformula: null,
        dateScope: 'strict_range',
        carryoverTarget: null,
        references: { tags: ['fi_320'], lineCodes: [], accountCodes: [] },
      },
    ]);
  });

  test('turns an aggregation_formula shortcut into a balance expression', () => {
    const title = fiReportLineByCode('domestic_sales');
    expect(title?.expressions).toHaveLength(1);
    expect(title?.expressions[0]?.xmlid).toBeNull();
    expect(title?.expressions[0]?.engine).toBe('aggregation');
    expect(title?.expressions[0]?.formula).toBe(
      'sale_25_5_and_24.balance + sale_14_and_13_5.balance + sale_10.balance',
    );
    expect(title?.expressions[0]?.references.lineCodes).toEqual([
      'sale_25_5_and_24',
      'sale_14_and_13_5',
      'sale_10',
    ]);
  });

  test('keeps the three expressions of base_goods_eu in document order', () => {
    const expressions = fiReportLineByCode('base_goods_eu')?.expressions ?? [];
    expect(expressions.map((e) => [e.xmlid, e.label, e.engine])).toEqual([
      ['tax_report_base_triangular_eu_tax_tag', 'triangular_tax', 'tax_tags'],
      ['tax_report_base_sales_goods_eu_tax_tag', 'goods_tax', 'tax_tags'],
      ['tax_report_base_sales_goods_eu_tag', 'balance', 'aggregation'],
    ]);
  });

  test('every aggregation term names an existing line and expression label', () => {
    for (const line of FI_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        if (expression.engine !== 'aggregation') continue;
        const cleaned = expression.formula.replace(/[\s()]/g, '');
        for (const term of cleaned.split(/[-+/*]/)) {
          if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
          const [code, label] = term.split('.') as [string, string];
          const target = linesByCode.get(code);
          expect(target).toBeDefined();
          expect(target?.expressions.some((e) => e.label === label)).toBe(true);
        }
      }
    }
  });
});

describe('Finnish VAT report tag references', () => {
  test('pins the tag reference set', () => {
    const tags = fiReportTagNames();
    expect(tags).toHaveLength(20);
    expect(tags).toContain('fi_320');
    expect(tags).toContain('fi_triangular');
    expect(tags).toContain('fi_vat_relief');
  });

  test('reports the one tag the tax bundle does not define', () => {
    expect(fiReportMissingTags()).toEqual(['fi_vat_relief']);
    const known = new Set(FI_TAX_TAG_NAMES);
    for (const tag of fiReportTagNames()) {
      if (tag !== 'fi_vat_relief') expect(known.has(tag)).toBe(true);
    }
  });

  test('every tax bundle tag is read by the report', () => {
    const reportTags = new Set(fiReportTagNames());
    for (const tax of FI_TAXES) {
      for (const line of tax.repartitionLines) {
        for (const tag of line.tagNames) expect(reportTags.has(tag)).toBe(true);
      }
    }
  });
});
