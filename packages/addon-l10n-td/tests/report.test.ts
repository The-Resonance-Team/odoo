import { describe, expect, test } from 'bun:test';

import {
  TD_TAXES,
  TD_TAX_REPORT,
  reportExpressionReferences,
  taxTagNames,
  type TdReportExpression,
} from '@odoo/addon-l10n-td';

const expressions: readonly TdReportExpression[] = TD_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineByXmlid = new Map(TD_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
const lineCodes = new Set(TD_TAX_REPORT.lines.map((line) => line.code));
const expr = (xmlid: string): TdReportExpression => {
  const found = expressions.find((expression) => expression.xmlid === xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const expressionOf = (lineCode: string, label: string): TdReportExpression => {
  const line = TD_TAX_REPORT.lines.find((row) => row.code === lineCode);
  const found = line?.expressions.find((expression) => expression.label === label);
  if (!found) throw new Error(`missing expression ${lineCode}.${label}`);
  return found;
};

describe('Chad VAT report structure (account_tax_report_data.xml:3-210)', () => {
  test('pins the XML header and columns', () => {
    expect(TD_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_td',
      name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
      rootReportRef: 'account.generic_tax_report',
      countryRef: 'base.td',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(TD_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_td_balance',
        sequence: 20,
        name: { en_US: 'Base', fr_FR: 'Base' },
        expressionLabel: 'base',
      },
      {
        xmlid: 'account_tax_report_td_tax',
        sequence: 30,
        name: { en_US: 'Tax', fr_FR: 'Taxe' },
        expressionLabel: 'tax',
      },
    ]);
  });

  test('pins the twelve lines: parent, loader sequence, level and engines', () => {
    const parentCode = (lineXmlid: string | null): string | null =>
      lineXmlid === null ? null : (lineByXmlid.get(lineXmlid)?.code ?? `?${lineXmlid}`);
    expect(
      TD_TAX_REPORT.lines.map((line) => [
        line.code,
        parentCode(line.parentXmlid),
        line.sequence,
        line.hierarchyLevel,
        line.expressions.map((expression) => `${expression.label}:${expression.engine}`).join(','),
      ]),
    ).toEqual([
      ['TD_SALES', null, 40, 0, 'base:aggregation,tax:aggregation'],
      ['TD_TAXABLE_18', 'TD_SALES', 50, 3, 'base:tax_tags,tax:tax_tags'],
      ['TD_TAXABLE_9', 'TD_SALES', 60, 3, 'base:tax_tags,tax:tax_tags'],
      ['TD_EXPORT', 'TD_SALES', 70, 3, 'base:tax_tags'],
      ['TD_SALE_EXEMPT', 'TD_SALES', 80, 3, 'base:tax_tags'],
      ['TD_VAT_DEDUCT', null, 90, 0, 'base:aggregation,tax:aggregation'],
      ['TD_PURC_TAXABLE', 'TD_VAT_DEDUCT', 100, 3, 'base:tax_tags,tax:tax_tags'],
      ['TD_IMPORT', 'TD_VAT_DEDUCT', 110, 3, 'base:tax_tags,tax:tax_tags'],
      ['TD_PURC_EXEMPT', 'TD_VAT_DEDUCT', 120, 3, 'base:tax_tags'],
      ['TD_NET', null, 130, 0, 'tax:aggregation'],
      ['TD_VAT_CREDIT', 'TD_NET', 140, 3, 'tax:aggregation'],
      ['TD_VAT_TO_PAY', 'TD_NET', 150, 3, 'tax:aggregation'],
    ]);
  });

  test('pins line and expression names, uniqueness and counts', () => {
    expect(TD_TAX_REPORT.lines).toHaveLength(12);
    expect(expressions).toHaveLength(18);
    expect(new Set(TD_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(12);
    expect(new Set(TD_TAX_REPORT.lines.map((line) => line.code)).size).toBe(12);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(18);
    expect(expressions.filter((expression) => expression.engine === 'tax_tags')).toHaveLength(11);
    expect(expressions.filter((expression) => expression.engine === 'aggregation')).toHaveLength(7);
    expect(
      TD_TAX_REPORT.lines.filter((line) => line.parentXmlid === null).map((line) => line.code),
    ).toEqual(['TD_SALES', 'TD_VAT_DEDUCT', 'TD_NET']);
    expect(
      TD_TAX_REPORT.lines
        .filter((line) => line.parentXmlid !== null)
        .every((line) => {
          return lineByXmlid.has(line.parentXmlid ?? '');
        }),
    ).toBe(true);
    expect(TD_TAX_REPORT.lines.map((line) => line.name.fr_FR)).toEqual([
      'Sortant',
      'Opérations taxables à 18%',
      'Opérations taxable à 9%',
      'Exportations',
      'Exonéré',
      'Entrant',
      'Taxable',
      'Importations',
      'Exonéré',
      'TVA Nette',
      'Crédit de TVA',
      'TVA à payer',
    ]);
  });

  test('pins every formula verbatim and the two subformulas', () => {
    expect(
      TD_TAX_REPORT.lines.map((line) =>
        line.expressions.map((expression) => `${expression.label}=${expression.formula}`),
      ),
    ).toEqual([
      [
        'base=TD_TAXABLE_18.base + TD_TAXABLE_9.base + TD_EXPORT.base + TD_SALE_EXEMPT.base',
        'tax=TD_TAXABLE_18.tax + TD_TAXABLE_9.tax',
      ],
      ['base=-base_18', 'tax=-tax_18'],
      ['base=-base_9', 'tax=-tax_9'],
      ['base=-export'],
      ['base=-sale_exempt'],
      [
        'base=TD_PURC_TAXABLE.base + TD_IMPORT.base + TD_PURC_EXEMPT.base',
        'tax=TD_PURC_TAXABLE.tax',
      ],
      ['base=purc_base', 'tax=purc_tax'],
      ['base=import_base', 'tax=import_tax'],
      ['base=purc_exempt'],
      ['tax=TD_VAT_CREDIT.tax + TD_VAT_TO_PAY.tax'],
      ['tax=TD_VAT_DEDUCT.tax - TD_SALES.tax'],
      ['tax=TD_SALES.tax - TD_VAT_DEDUCT.tax'],
    ]);
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(2);
    expect(expr('account_tax_report_line_td_credit_tax').subformula).toBe('if_above(EUR(0))');
    expect(expr('account_tax_report_line_td_to_pay_tax').subformula).toBe('if_above(EUR(0))');
  });

  test('tax_tags formulas read every tax-bundle tag plus the report-only import_tax', () => {
    const tags = new Set(
      expressions.flatMap((expression) => reportExpressionReferences(expression).tags),
    );
    const bundleTags = new Set(taxTagNames(TD_TAXES));
    // Every tag declared by a repartition line is read by the report...
    expect([...bundleTags].filter((tag) => !tags.has(tag))).toEqual([]);
    // ...and import_tax exists only on the report side: no TD tax repartition
    // line carries it, so Odoo creates it from the tax_tags expression.
    expect([...tags].filter((tag) => !bundleTags.has(tag))).toEqual(['import_tax']);
    expect(tags.size).toBe(11);
  });

  test('aggregation formulas only read lines of this report', () => {
    const referenced = new Set(
      expressions.flatMap((expression) => reportExpressionReferences(expression).lineCodes),
    );
    for (const code of referenced) expect(lineCodes.has(code)).toBe(true);
    expect([...referenced].sort()).toEqual(
      [...lineCodes].filter((code) => code !== 'TD_NET').sort(),
    );
    expect(expressionOf('TD_VAT_CREDIT', 'tax').formula).toBe('TD_VAT_DEDUCT.tax - TD_SALES.tax');
  });

  test('reportExpressionReferences follows the Odoo 20 parsers', () => {
    const taxTagsExpr: TdReportExpression = {
      xmlid: 'x',
      label: 'base',
      engine: 'tax_tags',
      formula: '--base_18',
      subformula: null,
    };
    expect(reportExpressionReferences(taxTagsExpr)).toEqual({ tags: ['base_18'], lineCodes: [] });

    const aggregationExpr: TdReportExpression = {
      xmlid: 'y',
      label: 'tax',
      engine: 'aggregation',
      formula: ' ( A.balance + B.balance ) - 2.0 * C.tax ',
      subformula: null,
    };
    expect(reportExpressionReferences(aggregationExpr)).toEqual({
      tags: [],
      lineCodes: ['A', 'B', 'C'],
    });

    const repeated: TdReportExpression = {
      xmlid: 'z',
      label: 'tax',
      engine: 'aggregation',
      formula: 'A.balance + A.tax',
      subformula: null,
    };
    expect(reportExpressionReferences(repeated).lineCodes).toEqual(['A']);
  });
});
