import { describe, expect, test } from 'bun:test';

import {
  BH_TAG_NAMES,
  BH_TAX_REPORTS,
  BhDataError,
  bhReportAggregationTargets,
  bhReportExpressions,
  bhReportTagNames,
  bhReportUnresolvedLineCodes,
  bhTaxReport,
  type BhReportExpression,
  type BhTaxReport,
} from '@odoo/addon-l10n-bh';

const full = bhTaxReport('full');
const simplified = bhTaxReport('simplified');
const byXmlid = (report: BhTaxReport, xmlid: string): BhReportExpression => {
  const found = bhReportExpressions(report).find((expression) => expression.xmlid === xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const normalized = (formula: string): string => formula.trim().replace(/\s+/g, ' ');
const count = (report: BhTaxReport, predicate: (expression: BhReportExpression) => boolean) =>
  bhReportExpressions(report).filter(predicate).length;

describe('BH VAT report structures (pinned odoo-old 67611077d3ee)', () => {
  test('both returns are carried in source order', () => {
    expect(BH_TAX_REPORTS.map((report) => report.kind)).toEqual(['full', 'simplified']);
    const error = (() => {
      try {
        bhTaxReport('other' as unknown as 'full');
      } catch (caught) {
        return caught as BhDataError;
      }
      throw new Error('expected the lookup to throw');
    })();
    expect(error).toBeInstanceOf(BhDataError);
    expect(error.code).toBe('unknown_report');
    expect(error.message).toBe('unknown_report: other');
  });

  test('pins the XML counts per return', () => {
    expect(full.columns).toHaveLength(3);
    expect(full.lines).toHaveLength(20);
    expect(bhReportExpressions(full)).toHaveLength(40);
    expect(count(full, (e) => e.engine === 'tax_tags')).toBe(18);
    expect(count(full, (e) => e.engine === 'aggregation')).toBe(8);
    expect(count(full, (e) => e.engine === 'external')).toBe(14);

    expect(simplified.columns).toHaveLength(2);
    expect(simplified.lines).toHaveLength(20);
    expect(bhReportExpressions(simplified)).toHaveLength(28);
    expect(count(simplified, (e) => e.engine === 'tax_tags')).toBe(18);
    expect(count(simplified, (e) => e.engine === 'aggregation')).toBe(8);
    expect(count(simplified, (e) => e.engine === 'external')).toBe(2);
  });

  test('every line and expression is represented exactly once', () => {
    for (const report of BH_TAX_REPORTS) {
      expect(new Set(report.lines.map((line) => line.xmlid)).size).toBe(20);
      const expressions = bhReportExpressions(report);
      expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(
        expressions.length,
      );
      for (const line of report.lines) {
        expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
          line.expressions.length,
        );
      }
    }
  });

  test('the report header keeps the XML configuration', () => {
    expect(full).toMatchObject({
      kind: 'full',
      xmlid: 'l10n_bh_tax_report_full',
      name: { en_US: 'Full VAT Return', ar: 'الصادرات' },
      countryRef: 'base.bh',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(simplified).toMatchObject({
      kind: 'simplified',
      xmlid: 'l10n_bh_tax_report_simplified',
      name: {
        en_US: 'Simplified VAT Return',
        ar: 'الإقرار المبسط لضريبة القيمة المضافة',
      },
      countryRef: 'base.bh',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
  });

  test('columns keep the auto_sequence order and the monetary default', () => {
    expect(full.columns).toEqual([
      {
        xmlid: 'l10n_bh_tax_report_full_base',
        sequence: 20,
        name: { en_US: 'Base', ar: 'القاعدة' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'l10n_bh_tax_report_full_adjustment',
        sequence: 30,
        name: { en_US: 'Adj./App.', ar: 'التعديل/التوزيع' },
        expressionLabel: 'adjustment',
        figureType: 'monetary',
      },
      {
        xmlid: 'l10n_bh_tax_report_full_tax',
        sequence: 40,
        name: { en_US: 'Tax', ar: 'الضريبة' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
    expect(simplified.columns.map((column) => [column.sequence, column.expressionLabel])).toEqual([
      [20, 'base'],
      [30, 'tax'],
    ]);
  });

  test('lines keep the auto_sequence order of each file', () => {
    expect(full.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 20 }, (_, index) => 50 + index * 10),
    );
    expect(simplified.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 20 }, (_, index) => 40 + index * 10),
    );
  });

  test('the line tree is complete and flat in depth-first order', () => {
    for (const report of BH_TAX_REPORTS) {
      const xmlids = new Set(report.lines.map((line) => line.xmlid));
      for (const line of report.lines) {
        if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
      }
      expect(
        report.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
      ).toEqual(
        report.kind === 'full'
          ? [null, null, 'bh_15']
          : ['bh_simp_1a', 'bh_simp_2', 'bh_simp_3', 'bh_simp_7', 'bh_simp_14', 'bh_simp_15'],
      );
    }
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const levels = (report: BhTaxReport) =>
      Object.fromEntries(
        [...new Set(report.lines.map((line) => line.hierarchyLevel))].map((level) => [
          level,
          report.lines.filter((line) => line.hierarchyLevel === level).length,
        ]),
      );
    expect(levels(full)).toEqual({ 0: 3, 3: 17 });
    expect(levels(simplified)).toEqual({ 0: 1, 1: 5, 3: 14 });
  });

  test('foldability follows the explicit values and _compute_foldability', () => {
    const foldability = (report: BhTaxReport) =>
      Object.fromEntries(
        ['always_unfolded', 'never_unfolded', 'foldable'].map((value) => [
          value,
          report.lines.filter((line) => line.foldability === value).length,
        ]),
      );
    expect(foldability(full)).toEqual({
      always_unfolded: 3,
      never_unfolded: 17,
      foldable: 0,
    });
    expect(foldability(simplified)).toEqual({
      always_unfolded: 13,
      never_unfolded: 4,
      foldable: 3,
    });
    expect(
      simplified.lines.filter((line) => line.foldability === 'foldable').map((line) => line.code),
    ).toEqual(['bh_simp_2', 'bh_simp_3', 'bh_simp_14']);
  });

  test('formulas are verbatim XML text', () => {
    expect(byXmlid(full, 'l10n_bh_tax_report_full_1a_base').formula).toBe('-1(a) B');
    expect(normalized(byXmlid(full, 'l10n_bh_tax_report_full_7_base').formula)).toBe(
      'bh_1a.base + bh_2.base + bh_3.base + bh_4.base + bh_5.base + bh_6.base',
    );
    expect(normalized(byXmlid(full, 'l10n_bh_tax_report_full_15_tax').formula)).toBe(
      '(bh_7.tax + bh_1a.adjustment*0.1) - (bh_14.tax + 0.1*(bh_8a.adjustment + bh_9a.adjustment + bh_10.adjustment + bh_11a.adjustment + bh_12.adjustment))',
    );
    expect(byXmlid(simplified, 'l10n_bh_tax_report_simplified_7_base').formula).toBe(
      'bh_simp_1a.base + bh_simp_2.base + bh_simp_3.base ',
    );
    expect(byXmlid(simplified, 'l10n_bh_tax_report_simplified_3_base').formula).toBe(
      'bh_3_1.base + bh_3_2.base',
    );
  });

  test('external expressions carry the editable subformula', () => {
    const external = (report: BhTaxReport) =>
      bhReportExpressions(report).filter((expression) => expression.engine === 'external');
    for (const expression of [...external(full), ...external(simplified)]) {
      expect(expression.formula).toBe('sum');
      expect(expression.subformula).toBe('editable');
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
  });

  test('tax_tags references name exactly the tax bundle tags', () => {
    const bundleTags = new Set(BH_TAG_NAMES);
    for (const report of BH_TAX_REPORTS) {
      for (const expression of bhReportExpressions(report)) {
        if (expression.engine !== 'tax_tags') continue;
        expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
        expect(expression.references.lineCodes).toEqual([]);
      }
      const tags = bhReportTagNames(report);
      expect(tags).toHaveLength(18);
      expect(tags.filter((tag) => !bundleTags.has(tag))).toEqual([]);
      expect(BH_TAG_NAMES.filter((tag) => !tags.includes(tag))).toEqual([]);
    }
  });

  test('aggregation references resolve to report line codes', () => {
    expect(bhReportUnresolvedLineCodes(full)).toEqual([]);
    expect(bhReportUnresolvedLineCodes(simplified)).toEqual([]);
    expect(bhReportAggregationTargets(full)).toHaveLength(17);
    expect(bhReportAggregationTargets(simplified)).toHaveLength(19);
    expect(byXmlid(full, 'l10n_bh_tax_report_full_15_tax').references.lineCodes).toEqual([
      'bh_7',
      'bh_1a',
      'bh_14',
      'bh_8a',
      'bh_9a',
      'bh_10',
      'bh_11a',
      'bh_12',
    ]);
    expect(
      byXmlid(simplified, 'l10n_bh_tax_report_simplified_18_tax').references.lineCodes,
    ).toEqual(['bh_simp_15', 'bh_simp_16', 'bh_simp_17']);
  });
});
