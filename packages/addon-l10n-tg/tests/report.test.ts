import { describe, expect, test } from 'bun:test';

import {
  TG_CHART,
  TG_TAX_REPORT,
  TgChartError,
  tgReportLine,
  type TgReportExpression,
} from '@odoo/addon-l10n-tg';

const expressions: readonly TgReportExpression[] = TG_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): TgReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly TgReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('TG VAT report structure (account_tax_report_data.xml)', () => {
  test('pins the XML counts: 2 columns, 19 lines, 29 expressions', () => {
    expect(TG_TAX_REPORT.columns).toHaveLength(2);
    expect(TG_TAX_REPORT.lines).toHaveLength(19);
    expect(expressions).toHaveLength(29);
    expect(byEngine('tax_tags')).toHaveLength(14);
    expect(byEngine('aggregation')).toHaveLength(12);
    expect(byEngine('external')).toHaveLength(3);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(TG_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(19);
    expect(new Set(TG_TAX_REPORT.lines.map((line) => line.code)).size).toBe(19);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(29);
    for (const line of TG_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(TG_TAX_REPORT.lines.filter((line) => line.expressions.length === 0)).toEqual([]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(TG_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of TG_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(TG_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    expect(TG_TAX_REPORT.sequence).toBe(10);
    expect(TG_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(TG_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      TG_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
  });

  test('hierarchy level follows the XML roots and _compute_hierarchy_level', () => {
    expect(
      Object.fromEntries(TG_TAX_REPORT.lines.map((line) => [line.code, line.hierarchyLevel])),
    ).toEqual({
      TG_SALES: 0,
      TG_NON_TAXABLE: 3,
      TG_SALE_EXEMPT: 5,
      TG_SALE_NOT_IMPOSABLE: 5,
      TG_EXPORT: 5,
      TG_TAXABLE: 3,
      TG_TAXABLE_18: 5,
      TG_TAXABLE_PM: 5,
      TG_TAXABLE_SD: 5,
      TG_TAXABLE_EXPORT: 5,
      TG_VAT_DEDUCT: 0,
      TG_VAT_REPORTED: 3,
      TG_GOODS_SERVICE: 3,
      TG_Assets: 3,
      TG_ADD_RED: 3,
      TG_REIMBURSEMENT: 3,
      TG_NET_VAT: 0,
      TG_TO_PAY: 3,
      TG_REPORT: 3,
    });
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      TG_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of TG_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
      );
      const expected = parents.has(line.xmlid)
        ? 'always_unfolded'
        : aggregates
          ? 'never_unfolded'
          : 'always_unfolded';
      expect(line.foldability).toBe(expected);
    }
    expect(
      TG_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(14);
    expect(
      TG_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((l) => l.code),
    ).toEqual(['TG_VAT_REPORTED', 'TG_ADD_RED', 'TG_REIMBURSEMENT', 'TG_TO_PAY', 'TG_REPORT']);
    expect(TG_TAX_REPORT.lines.filter((line) => line.foldability === 'foldable')).toEqual([]);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_tg_sales_base_tag').formula).toBe(
      'TG_NON_TAXABLE.base + TG_TAXABLE.base',
    );
    expect(expr('account_tax_report_line_tg_sales_non_taxable_exempt_base_tag').formula).toBe(
      '-TG_3',
    );
    expect(expr('account_tax_report_line_tg_sales_taxable_base_tag').formula).toBe(
      'TG_TAXABLE_18.base + TG_TAXABLE_PM.base + TG_TAXABLE_SD.base + TG_TAXABLE_EXPORT.base',
    );
    expect(expr('account_tax_report_line_tg_deductible_tax_tag').formula).toBe(
      'TG_VAT_REPORTED.tax + TG_GOODS_SERVICE.tax + TG_Assets.tax - TG_ADD_RED.tax + TG_REIMBURSEMENT.tax',
    );
    expect(expr('account_tax_report_line_tg_net_vat_tax_tag').formula).toBe(
      'TG_SALES.tax - TG_VAT_DEDUCT.tax',
    );
    expect(expr('account_tax_report_line_tg_to_report_tax_tag').formula).toBe(
      'TG_VAT_DEDUCT.tax - TG_SALES.tax',
    );
    expect(expr('account_tax_report_line_tg_to_report_tax_carryover').formula).toBe(
      'TG_REPORT.tax',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_line_tg_deductible_reported_tax_tag_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(4);
    expect(expressions.filter((expression) => expression.subformula === 'editable')).toHaveLength(
      2,
    );
    expect(expr('account_tax_report_line_tg_to_pay_tax_tag').subformula).toBe('if_above(XOF(0))');
    expect(expr('account_tax_report_line_tg_to_report_tax_tag').subformula).toBe(
      'if_above(XOF(0))',
    );
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(1);
    expect(expr('account_tax_report_line_tg_to_report_tax_carryover').carryoverTarget).toBe(
      'TG_VAT_REPORTED._applied_carryover_tax',
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(14);
    // Every report tag is used by a TG tax repartition line, and vice versa.
    const bundleTags = new Set(
      TG_CHART.taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...tags].sort()).toEqual([...bundleTags].sort());
  });

  test('aggregation references resolve to report line codes', () => {
    const lineCodes = new Set(TG_TAX_REPORT.lines.map((line) => line.code));
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_tg_deductible_tax_tag').references.lineCodes).toEqual([
      'TG_VAT_REPORTED',
      'TG_GOODS_SERVICE',
      'TG_Assets',
      'TG_ADD_RED',
      'TG_REIMBURSEMENT',
    ]);
    expect(expr('account_tax_report_line_tg_sales_taxable_base_tag').references.lineCodes).toEqual([
      'TG_TAXABLE_18',
      'TG_TAXABLE_PM',
      'TG_TAXABLE_SD',
      'TG_TAXABLE_EXPORT',
    ]);
    expect(expr('account_tax_report_line_tg_net_vat_tax_tag').references.lineCodes).toEqual([
      'TG_SALES',
      'TG_VAT_DEDUCT',
    ]);
  });

  test('external expressions read no report data', () => {
    for (const expression of byEngine('external')) {
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
  });

  test('the header keeps the XML configuration', () => {
    expect(TG_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_tg',
      name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.tg',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(TG_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual(['base', 'tax']);
    expect(TG_TAX_REPORT.columns.map((column) => column.figureType)).toEqual([
      'monetary',
      'monetary',
    ]);
  });

  test('tgReportLine looks a line up by code and fails closed', () => {
    expect(tgReportLine('TG_SALES').xmlid).toBe('account_tax_report_line_tg_sales');
    expect(tgReportLine('TG_REPORT').sequence).toBe(220);
    try {
      tgReportLine('NOPE');
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(TgChartError);
      expect((error as TgChartError).code).toBe('unknown_report_line');
    }
  });
});
