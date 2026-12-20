import { describe, expect, test } from 'bun:test';

import {
  CM_TAX_REPORT,
  cmChartBundle,
  cmReportAggregationTargets,
  cmReportExpressions,
  cmReportTagNames,
  cmReportUnresolvedLineCodes,
  type CmReportExpression,
} from '@odoo/addon-l10n-cm';

const expressions = cmReportExpressions();
const byXmlid = (xmlid: string): CmReportExpression => {
  const found = expressions.find((expression) => expression.xmlid === xmlid);
  if (!found) throw new Error('missing expression ' + xmlid);
  return found;
};
const count = (predicate: (expression: CmReportExpression) => boolean): number =>
  expressions.filter(predicate).length;

describe('CM VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts', () => {
    expect(CM_TAX_REPORT.columns).toHaveLength(2);
    expect(CM_TAX_REPORT.lines).toHaveLength(28);
    expect(expressions).toHaveLength(30);
    expect(count((e) => e.engine === 'tax_tags')).toBe(10);
    expect(count((e) => e.engine === 'aggregation')).toBe(12);
    expect(count((e) => e.engine === 'external')).toBe(8);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CM_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(28);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(30);
    for (const line of CM_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the report header keeps the XML configuration', () => {
    expect(CM_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_cm',
      name: { en_US: 'VAT Report', fr: 'Déclaration TVA' },
      countryRef: 'base.cm',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
  });

  test('columns keep the auto_sequence order and the monetary default', () => {
    expect(CM_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_cm_balance',
        sequence: 20,
        name: { en_US: 'Base', fr: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'account_tax_report_cm_tax',
        sequence: 30,
        name: { en_US: 'Tax', fr: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('lines keep the auto_sequence order in depth-first document order', () => {
    expect(CM_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 28 }, (_, index) => 40 + index * 10),
    );
  });

  test('the line tree is complete and flat in depth-first order', () => {
    const xmlids = new Set(CM_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CM_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(
      CM_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual(['CM_TURNOVER', 'CM_DEDUCTIBLE', 'CM_ADJUSTMENTS', 'CM_TO_PAY']);
    expect(
      CM_TAX_REPORT.lines
        .filter((line) => line.parentXmlid !== null)
        .map((line) => line.parentXmlid),
    ).toHaveLength(24);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const levels = Object.fromEntries(
      [...new Set(CM_TAX_REPORT.lines.map((line) => line.hierarchyLevel))].map((level) => [
        level,
        CM_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === level).length,
      ]),
    );
    // The four top lines set 0 explicitly; a child of a level-0 line adds 3.
    expect(levels).toEqual({ 0: 4, 3: 24 });
  });

  test('foldability follows _compute_foldability', () => {
    const foldability = Object.fromEntries(
      ['always_unfolded', 'never_unfolded', 'foldable'].map((value) => [
        value,
        CM_TAX_REPORT.lines.filter((line) => line.foldability === value).length,
      ]),
    );
    expect(foldability).toEqual({ always_unfolded: 12, never_unfolded: 16, foldable: 0 });
  });

  test('formulas are verbatim XML text', () => {
    expect(byXmlid('account_tax_report_line_cm_turnover_normal_base').formula).toBe('-CM_10_base');
    expect(byXmlid('account_tax_report_line_cm_turnover_global_base').formula).toBe(
      'CM_NORMAL.base + CM_EXCISE.base + CM_OTHER.base + CM_EXPORT.base + CM_EXEMPT.base',
    );
    expect(byXmlid('account_tax_report_line_cm_vat_to_pay_tax').formula).toBe(
      'CM_COLLECTED.tax - CM_DEDUCTIBLE_VAT_29.tax - CM_ADJUSTMENT_TO_DEDUCT.tax + CM_ADJUSTMENT_TO_PAY.tax',
    );
    expect(byXmlid('account_tax_report_line_cm_vat_to_pay_tax').subformula).toBe(
      'if_above(XAF(0))',
    );
  });

  test('external expressions are editable sums except the carryover lookup', () => {
    const external = expressions.filter((expression) => expression.engine === 'external');
    const editable = external.filter((expression) => expression.subformula === 'editable');
    expect(editable).toHaveLength(7);
    for (const expression of editable) {
      expect(expression.formula).toBe('sum');
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
    const carryover = external.filter((expression) => expression.subformula === null);
    expect(carryover.map((expression) => expression.xmlid)).toEqual([
      'account_tax_report_line_cm_credit_report_tax_carryover',
    ]);
    expect(carryover[0].formula).toBe('most_recent');
    expect(carryover[0].dateScope).toBe('previous_return_period');
  });

  test('carryover targets are kept', () => {
    expect(byXmlid('account_tax_report_line_cm_vat_credit_to_report_tax').carryoverTarget).toBe(
      null,
    );
    expect(
      byXmlid('account_tax_report_line_cm_vat_credit_to_report_carryover').carryoverTarget,
    ).toBe('CM_CREDIT_REPORTED._applied_carryover_tax');
    for (const expression of expressions) {
      if (expression.carryoverTarget === null) {
        expect(expression.dateScope).toBe(
          expression.xmlid === 'account_tax_report_line_cm_credit_report_tax_carryover'
            ? 'previous_return_period'
            : 'strict_range',
        );
      }
    }
  });

  test('tax_tags references name the tags, including report-only ones', () => {
    const reportTags = cmReportTagNames();
    expect(reportTags).toHaveLength(10);
    const bundleTags = new Set(cmChartBundle('cm').tagNames);
    expect(reportTags.filter((tag) => !bundleTags.has(tag))).toEqual([
      'CM_12_base',
      'CM_12_tax',
      'CM_20',
      'CM_21',
    ]);
    for (const expression of expressions) {
      if (expression.engine !== 'tax_tags') continue;
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
  });

  test('aggregation references resolve to report line codes', () => {
    expect(cmReportUnresolvedLineCodes()).toEqual([]);
    expect(cmReportAggregationTargets()).toHaveLength(23);
    expect(byXmlid('account_tax_report_line_cm_vat_to_pay_tax').references.lineCodes).toEqual([
      'CM_COLLECTED',
      'CM_DEDUCTIBLE_VAT_29',
      'CM_ADJUSTMENT_TO_DEDUCT',
      'CM_ADJUSTMENT_TO_PAY',
    ]);
    expect(byXmlid('account_tax_report_line_cm_credit_report_tax').references.lineCodes).toEqual([
      'CM_CREDIT_REPORTED',
    ]);
  });
});
