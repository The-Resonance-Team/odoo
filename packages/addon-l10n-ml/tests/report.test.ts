import { describe, expect, test } from 'bun:test';

import {
  ML_CHART_BUNDLE,
  ML_VAT_REPORT,
  buildMlVatReport,
  type MlReportExpression,
  type MlReportLine,
} from '@odoo/addon-l10n-ml';

const expressions: readonly MlReportExpression[] = ML_VAT_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineByCode = new Map(ML_VAT_REPORT.lines.map((line) => [line.code, line]));
const expressionByXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): MlReportExpression => {
  const found = expressionByXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const line = (code: string): MlReportLine => {
  const found = lineByCode.get(code);
  if (!found) throw new Error(`missing line ${code}`);
  return found;
};
const byEngine = (engine: string): readonly MlReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('Mali VAT report structure (l10n_ml data/account_tax_report_data.xml)', () => {
  test('pins the XML counts: 2 columns, 20 lines, 34 expressions', () => {
    expect(ML_VAT_REPORT.columns).toHaveLength(2);
    expect(ML_VAT_REPORT.lines).toHaveLength(20);
    expect(expressions).toHaveLength(34);
    expect(byEngine('tax_tags')).toHaveLength(14);
    expect(byEngine('aggregation')).toHaveLength(15);
    expect(byEngine('external')).toHaveLength(5);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(ML_VAT_REPORT.lines.map((row) => row.xmlid)).size).toBe(20);
    expect(new Set(ML_VAT_REPORT.lines.map((row) => row.code)).size).toBe(20);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(34);
    for (const row of ML_VAT_REPORT.lines) {
      expect(new Set(row.expressions.map((expression) => expression.label)).size).toBe(
        row.expressions.length,
      );
    }
    expect(
      ML_VAT_REPORT.lines.filter((row) => row.expressions.length === 0).map((row) => row.code),
    ).toEqual([]);
  });

  test('the line tree keeps its parents and the auto_sequence order', () => {
    const lineXmlids = new Set(ML_VAT_REPORT.lines.map((row) => row.xmlid));
    for (const row of ML_VAT_REPORT.lines) {
      if (row.parentXmlid !== null) expect(lineXmlids.has(row.parentXmlid)).toBe(true);
    }
    expect(ML_VAT_REPORT.lines.filter((row) => row.parentXmlid === null)).toHaveLength(10);
    expect(ML_VAT_REPORT.sequence).toBe(10);
    expect(ML_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(ML_VAT_REPORT.lines.map((row) => row.sequence)).toEqual(
      ML_VAT_REPORT.lines.map((_, index) => 40 + index * 10),
    );
    expect(line('ML_TAXABLE_18').parentXmlid).toBe('account_tax_report_line_ml_sales');
    expect(line('ML_TAXABLE_SD_18').parentXmlid).toBe('account_tax_report_line_ml_sales_sd');
    expect(line('ML_PURC_TAXABLE').parentXmlid).toBe('account_tax_report_line_ml_deductible');
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    expect(line('ML_SALES').hierarchyLevel).toBe(1);
    expect(line('ML_TAXABLE_18').hierarchyLevel).toBe(3);
    expect(line('ML_TAXABLE_SD').hierarchyLevel).toBe(3);
    expect(line('ML_TAXABLE_SD_18').hierarchyLevel).toBe(5);
    expect(line('ML_TAXABLE_SD_5').hierarchyLevel).toBe(5);
    expect(line('ML_PURC_TAXABLE').hierarchyLevel).toBe(3);
    expect(line('ML_TO_PAY').hierarchyLevel).toBe(1);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      ML_VAT_REPORT.lines.flatMap((row) => (row.parentXmlid === null ? [] : [row.parentXmlid])),
    );
    for (const row of ML_VAT_REPORT.lines) {
      const aggregates = row.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      const expected = parents.has(row.xmlid)
        ? 'always_unfolded'
        : aggregates
          ? 'never_unfolded'
          : 'always_unfolded';
      expect(row.foldability).toBe(expected);
    }
    expect(ML_VAT_REPORT.lines.filter((row) => row.foldability === 'always_unfolded')).toHaveLength(
      8,
    );
    expect(ML_VAT_REPORT.lines.filter((row) => row.foldability === 'never_unfolded')).toHaveLength(
      12,
    );
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_ml_sales_base').formula).toBe(
      'ML_TAXABLE_18.base + ML_TAXABLE_5.base + ML_TAXABLE_SD.base + ML_EXPORT.base + ML_SALE_EXEMPT.base',
    );
    expect(expr('account_tax_report_line_ml_sales_export_base').formula).toBe('-export');
    expect(expr('account_tax_report_line_ml_to_pay_tax').formula).toBe(
      'ML_SALES.tax - ML_DEDUCTIONS.tax',
    );
    expect(expr('account_tax_report_line_ml_purchases_credit_reported_tax').formula).toBe(
      'ML_CREDIT_REPORTED._applied_carryover_tax',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(
      expr('account_tax_report_line_ml_purchases_credit_reported_tax_carryover').dateScope,
    ).toBe('previous_return_period');
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(7);
    expect(expressions.filter((expression) => expression.subformula === 'editable')).toHaveLength(
      4,
    );
    expect(expr('account_tax_report_line_ml_to_pay_tax').subformula).toBe('if_above(XOF(0))');
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(1);
    expect(
      expr('account_tax_report_line_ml_credit_report_deductions_carryover').carryoverTarget,
    ).toBe('ML_CREDIT_REPORTED._applied_carryover_tax');
    expect(expr('account_tax_report_line_ml_credit_report_deductions_tax').carryoverTarget).toBe(
      null,
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-+/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect([...tags].sort()).toEqual([...ML_CHART_BUNDLE.tagNames].sort());
  });

  test('aggregation references resolve to report line codes, including self references', () => {
    const lineCodes = new Set(ML_VAT_REPORT.lines.map((row) => row.code));
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_ml_sales_base').references.lineCodes).toEqual([
      'ML_TAXABLE_18',
      'ML_TAXABLE_5',
      'ML_TAXABLE_SD',
      'ML_EXPORT',
      'ML_SALE_EXEMPT',
    ]);
    expect(
      expr('account_tax_report_line_ml_purchases_credit_reported_tax').references.lineCodes,
    ).toEqual(['ML_CREDIT_REPORTED']);
    expect(
      expr('account_tax_report_line_ml_credit_report_deductions_carryover').references.lineCodes,
    ).toEqual(['ML_CREDIT_REPROT_DEDU']);
  });

  test('external expressions reference nothing', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references).toEqual({ tags: [], lineCodes: [] });
    }
  });

  test('the header and columns keep the XML configuration', () => {
    expect(ML_VAT_REPORT).toMatchObject({
      xmlid: 'account_tax_report_ml',
      countryRef: 'base.ml',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(ML_VAT_REPORT.name).toEqual({ en_US: 'VAT Report', fr_FR: 'Déclaration TVA' });
    expect(ML_VAT_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_ml_balance',
        sequence: 20,
        name: { en_US: 'Base', fr_FR: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'account_tax_report_ml_tax',
        sequence: 30,
        name: { en_US: 'Tax', fr_FR: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('the builder derives the same structure from its inputs', () => {
    expect(buildMlVatReport()).toEqual(ML_VAT_REPORT);
  });
});
