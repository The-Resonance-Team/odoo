import { describe, expect, test } from 'bun:test';

import {
  ET_TAG_NAMES,
  ET_TAX_REPORT,
  type EtReportExpression,
  type EtReportLine,
} from '@odoo/addon-l10n-et';

const lines: readonly EtReportLine[] = ET_TAX_REPORT.lines;
const expressions: readonly EtReportExpression[] = lines.flatMap((line) => line.expressions);
const explicit = expressions.filter((expression) => expression.xmlid !== null);
const shortcut = expressions.filter((expression) => expression.xmlid === null);
const lineCodes = new Set(lines.flatMap((line) => (line.code === null ? [] : [line.code])));
const byXmlid = new Map(explicit.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): EtReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly EtReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('ET Tax Report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 29 lines, 20 explicit + 9 shortcut expressions', () => {
    expect(ET_TAX_REPORT.columns).toHaveLength(1);
    expect(lines).toHaveLength(29);
    expect(explicit).toHaveLength(20);
    expect(shortcut).toHaveLength(9);
    expect(byEngine('tax_tags')).toHaveLength(20);
    expect(byEngine('aggregation')).toHaveLength(9);
  });

  test('every line and explicit expression is represented exactly once', () => {
    expect(new Set(lines.map((line) => line.xmlid)).size).toBe(29);
    expect(new Set(explicit.map((expression) => expression.xmlid)).size).toBe(20);
    const codes = lines.flatMap((line) => (line.code === null ? [] : [line.code]));
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toHaveLength(22);
    expect(lines.filter((line) => line.code === null).map((line) => line.xmlid)).toEqual([
      'account_tax_report_purch_vt',
      'account_tax_report_purch_withholding',
      'account_tax_report_sale_vat',
      'account_tax_report_sale_withholding',
      'account_tax_report_net_vat',
      'account_tax_report_net_purch_witholding',
      'account_tax_report_net_sale_witholding',
    ]);
    for (const line of lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
  });

  test('the line tree is complete and keeps the XML order', () => {
    const lineXmlids = new Set(lines.map((line) => line.xmlid));
    for (const line of lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(lines.filter((line) => line.parentXmlid === null)).toHaveLength(7);
    expect(lines.filter((line) => line.parentXmlid !== null)).toHaveLength(22);
    expect(lines[0].xmlid).toBe('account_tax_report_purch_vt');
    expect(lines.at(-1)?.xmlid).toBe('account_tax_report_net_sale_vat_witheld');
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    expect(lines.map((line) => line.hierarchyLevel)).toEqual(
      lines.map((line) =>
        line.parentXmlid === null
          ? 0
          : line.parentXmlid === 'account_tax_report_purch_vat' ||
              line.parentXmlid === 'account_tax_report_net_sale_vat'
            ? 5
            : 3,
      ),
    );
    const count = (level: number) => lines.filter((line) => line.hierarchyLevel === level).length;
    expect([count(0), count(3), count(5)]).toEqual([7, 20, 2]);
  });

  test('the auto_sequence counter runs 10-510 over the explicit records', () => {
    expect(ET_TAX_REPORT.sequence).toBe(10);
    expect(ET_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    const sequences = [
      ...lines.map((line) => line.sequence),
      ...explicit.map((expression) => expression.sequence),
    ].sort((left, right) => left - right);
    expect(sequences).toEqual(Array.from({ length: 49 }, (_, index) => 30 + index * 10));
    expect(shortcut.every((expression) => expression.sequence === 0)).toBe(true);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of lines) {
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
    expect(lines.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(29);
  });

  test('aggregation shortcuts become expressions with the verbatim formula', () => {
    const purchaseVat = lines.find((line) => line.xmlid === 'account_tax_report_purch_vat');
    expect(purchaseVat?.aggregationFormula).toBe('ET_PURCHASE_VAT_RATED_15.balance');
    expect(purchaseVat?.expressions).toEqual([
      {
        xmlid: null,
        label: 'balance',
        engine: 'aggregation',
        formula: 'ET_PURCHASE_VAT_RATED_15.balance',
        subformula: null,
        dateScope: 'strict_range',
        carryoverTarget: null,
        sequence: 0,
        references: {
          tags: [],
          lineCodes: ['ET_PURCHASE_VAT_RATED_15'],
          accountCodes: [],
        },
      },
    ]);
    expect(lines.filter((line) => line.aggregationFormula !== null)).toHaveLength(9);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_purch_vt_out_scope_tag').formula).toBe(
      'Taxable Purchase VAT Out of Scope',
    );
    expect(expr('account_tax_report_sale_vat_out_scope_tag').formula).toBe(
      '-Taxable Sales VAT Out of Scope (Sales)',
    );
    expect(expr('account_tax_report_net_sale_witheld_35_tag').formula).toBe(
      '-35% Withheld on Sales',
    );
    expect(expr('account_tax_report_net_sale_vat_witheld_tag').formula).toBe(
      '-VAT Withheld on Sales',
    );
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([
        expression.formula.trim().replace(/\s+/g, ' ').replace(/^-/, ''),
      ]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(explicit.flatMap((expression) => expression.references.tags));
    expect([...tags].sort()).toEqual([...ET_TAG_NAMES].sort());
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    const netVat = lines.find((line) => line.xmlid === 'account_tax_report_net_vat');
    expect(netVat?.expressions[0].references.lineCodes).toEqual([
      'ET_PURCHASE_VAT',
      'ET_SALES_VAT',
    ]);
    expect(expr('account_tax_report_net_sale_vat_15_tag').references.lineCodes).toEqual([]);
  });

  test('the header keeps the XML configuration', () => {
    expect(ET_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: 'Tax Report',
      countryRef: 'base.et',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
    });
    expect(ET_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'tax_report_balance',
      sequence: 20,
      name: 'Balance',
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
  });
});
