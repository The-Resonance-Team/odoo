import { describe, expect, test } from 'bun:test';

import {
  GN_CHARTS,
  GN_VAT_REPORT,
  verifyGnTaxReport,
  type GnReportExpression,
} from '@odoo/addon-l10n-gn';

const expressions: readonly GnReportExpression[] = GN_VAT_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expression = (xmlid: string): GnReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const line = (code: string) => {
  const found = GN_VAT_REPORT.lines.find((row) => row.code === code);
  if (!found) throw new Error(`missing line ${code}`);
  return found;
};
const byEngine = (engine: string): readonly GnReportExpression[] =>
  expressions.filter((row) => row.engine === engine);

describe('GN VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 13 lines, 20 expressions', () => {
    expect(GN_VAT_REPORT.columns).toHaveLength(2);
    expect(GN_VAT_REPORT.lines).toHaveLength(13);
    expect(expressions).toHaveLength(20);
    expect(byEngine('tax_tags')).toHaveLength(11);
    expect(byEngine('aggregation')).toHaveLength(9);
    expect(byEngine('text')).toHaveLength(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(GN_VAT_REPORT.lines.map((row) => row.xmlid)).size).toBe(13);
    expect(new Set(GN_VAT_REPORT.lines.map((row) => row.code)).size).toBe(13);
    expect(new Set(expressions.map((row) => row.xmlid)).size).toBe(20);
    expect(verifyGnTaxReport()).toEqual([]);
  });

  test('the line tree is complete and keeps document order', () => {
    const index = new Map(GN_VAT_REPORT.lines.map((row, position) => [row.xmlid, position]));
    for (const row of GN_VAT_REPORT.lines) {
      if (row.parentXmlid !== null) {
        expect(index.has(row.parentXmlid)).toBe(true);
        expect(index.get(row.parentXmlid)!).toBeLessThan(index.get(row.xmlid)!);
      }
    }
    expect(GN_VAT_REPORT.lines.filter((row) => row.parentXmlid === null)).toHaveLength(3);
    // The root <odoo> has no auto_sequence: every sequence keeps the default 0.
    expect(GN_VAT_REPORT.sequence).toBe(0);
    expect(GN_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([0, 0]);
    expect(GN_VAT_REPORT.lines.every((row) => row.sequence === 0)).toBe(true);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    const levels = Object.fromEntries(
      GN_VAT_REPORT.lines.map((row) => [row.code, row.hierarchyLevel]),
    );
    expect(levels).toEqual({
      GN_SALES: 0,
      GN_TAXABLE: 3,
      GN_EXPORT: 3,
      GN_SALE_EXEMPT: 3,
      GN_VAT_DEDUCT: 0,
      GN_PURC_TAXABLE: 3,
      GN_GOOD: 5,
      GN_SERVICE: 5,
      GN_IMPORT: 3,
      GN_PURC_EXEMPT: 3,
      GN_NET: 0,
      GN_VAT_CREDIT: 3,
      GN_VAT_TO_PAY: 3,
    });
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(
      GN_VAT_REPORT.lines
        .filter((row) => row.foldability === 'never_unfolded')
        .map((row) => row.code),
    ).toEqual(['GN_VAT_CREDIT', 'GN_VAT_TO_PAY']);
    expect(GN_VAT_REPORT.lines.filter((row) => row.foldability === 'always_unfolded')).toHaveLength(
      11,
    );
    expect(GN_VAT_REPORT.lines.every((row) => row.foldability !== 'foldable')).toBe(true);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expression('account_tax_report_line_gn_sales_base_tag').formula).toBe(
      'GN_TAXABLE.base + GN_EXPORT.base + GN_SALE_EXEMPT.base',
    );
    expect(expression('account_tax_report_line_gn_sales_taxable_base_tag').formula).toBe(
      '-sale_base',
    );
    expect(expression('account_tax_report_line_gn_net_tag').formula).toBe(
      'GN_VAT_CREDIT.tax + GN_VAT_TO_PAY.tax',
    );
    expect(expression('account_tax_report_line_gn_credit_tax').formula).toBe(
      'GN_VAT_DEDUCT.tax - GN_SALES.tax',
    );
    expect(expression('account_tax_report_line_gn_to_pay_tax').formula).toBe(
      'GN_SALES.tax - GN_VAT_DEDUCT.tax',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expression('account_tax_report_line_gn_credit_tax').subformula).toBe('if_above(EUR(0))');
    expect(expression('account_tax_report_line_gn_to_pay_tax').subformula).toBe('if_above(EUR(0))');
    expect(expressions.filter((row) => row.subformula !== null)).toHaveLength(2);
    expect(expressions.every((row) => row.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((row) => row.carryoverTarget === null)).toBe(true);
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = new Set(GN_VAT_REPORT.lines.map((row) => row.code));
    for (const row of byEngine('aggregation')) {
      expect(row.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of row.references.lineCodes) expect(codes.has(code)).toBe(true);
      expect(row.references.tags).toEqual([]);
    }
    expect(expression('account_tax_report_line_gn_sales_base_tag').references.lineCodes).toEqual([
      'GN_TAXABLE',
      'GN_EXPORT',
      'GN_SALE_EXEMPT',
    ]);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const row of byEngine('tax_tags')) {
      const normalized = row.formula.trim().replace(/\s+/g, ' ');
      expect(row.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(row.references.lineCodes).toEqual([]);
      expect(row.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((row) => row.references.tags));
    expect(tags.size).toBe(11);
    expect(tags.has('import_tax')).toBe(true);
  });

  test('every tax tag of both charts exists in the report', () => {
    const reportTags = new Set(expressions.flatMap((row) => row.references.tags));
    for (const chart of Object.values(GN_CHARTS)) {
      for (const tax of chart.taxes) {
        for (const repartition of tax.repartitionLines) {
          for (const tag of repartition.tagNames) expect(reportTags.has(tag)).toBe(true);
        }
      }
    }
    // import_tax is report-only: no tax repartition line carries it.
    const taxTags = new Set(
      Object.values(GN_CHARTS).flatMap((chart) =>
        chart.taxes.flatMap((tax) => tax.repartitionLines.flatMap((row) => row.tagNames)),
      ),
    );
    expect([...reportTags].filter((tag) => !taxTags.has(tag))).toEqual(['import_tax']);
  });

  test('the header keeps the XML configuration', () => {
    expect(GN_VAT_REPORT).toMatchObject({
      xmlid: 'account_tax_report_gn',
      countryRef: 'base.gn',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(GN_VAT_REPORT.name).toEqual({ en_US: 'VAT Report', fr_FR: 'Déclaration TVA' });
    expect(GN_VAT_REPORT.columns.map((column) => column.expressionLabel)).toEqual(['base', 'tax']);
    expect(GN_VAT_REPORT.columns.every((column) => column.figureType === 'monetary')).toBe(true);
    expect(line('GN_NET').name).toEqual({ en_US: 'Net VAT', fr_FR: 'TVA nette' });
  });
});
