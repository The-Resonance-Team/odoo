import { describe, expect, test } from 'bun:test';

import {
  CG_TAG_NAMES,
  CG_TAX_REPORT,
  CgDataError,
  validateCgTaxReport,
  type CgReportExpression,
} from '@odoo/addon-l10n-cg';

const expressions: readonly CgReportExpression[] = CG_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(CG_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): CgReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly CgReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('CG VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 12 lines, 18 expressions', () => {
    expect(CG_TAX_REPORT.columns).toHaveLength(2);
    expect(CG_TAX_REPORT.lines).toHaveLength(12);
    expect(expressions).toHaveLength(18);
    expect(byEngine('aggregation')).toHaveLength(7);
    expect(byEngine('tax_tags')).toHaveLength(11);
    expect(byEngine('external')).toHaveLength(0);
    expect(byEngine('text')).toHaveLength(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CG_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(12);
    expect(new Set(CG_TAX_REPORT.lines.map((line) => line.code)).size).toBe(12);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(18);
    for (const line of CG_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      CG_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual([]);
    expect(
      CG_TAX_REPORT.lines
        .filter((line) => line.expressions.length > 1)
        .map((line) => [line.code, line.expressions.length]),
    ).toEqual([
      ['CG_SALES', 2],
      ['CG_TAXABLE_18', 2],
      ['CG_TAXABLE_9', 2],
      ['CG_VAT_DEDUCT', 2],
      ['CG_PURC_TAXABLE', 2],
      ['CG_IMPORT', 2],
    ]);
  });

  test('the line tree is complete and hierarchy levels follow the precompute', () => {
    const lineXmlids = new Set(CG_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CG_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(CG_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(3);
    // The XML sets hierarchy_level 0 on the three top-level lines; a child is
    // computed +3 below a level-0 parent (account_report.py:467-476).
    expect(CG_TAX_REPORT.lines.find((line) => line.code === 'CG_TAXABLE_18')?.hierarchyLevel).toBe(
      3,
    );
    expect(CG_TAX_REPORT.lines.find((line) => line.code === 'CG_VAT_CREDIT')?.hierarchyLevel).toBe(
      3,
    );
    expect(Math.max(...CG_TAX_REPORT.lines.map((line) => line.hierarchyLevel))).toBe(3);
    expect(
      CG_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 0).map((line) => line.code),
    ).toEqual(['CG_SALES', 'CG_VAT_DEDUCT', 'CG_NET']);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      CG_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of CG_TAX_REPORT.lines) {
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
      CG_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(10);
    expect(
      CG_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(2);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_cg_sales_base').formula).toBe(
      'CG_TAXABLE_18.base + CG_TAXABLE_9.base + CG_EXPORT.base + CG_SALE_EXEMPT.base',
    );
    expect(expr('account_tax_report_line_cg_purchases_base').formula).toBe(
      'CG_PURC_TAXABLE.base + CG_IMPORT.base + CG_PURC_EXEMPT.base',
    );
    expect(expr('account_tax_report_line_cg_credit_tax').formula).toBe(
      'CG_VAT_DEDUCT.tax - CG_SALES.tax',
    );
    expect(expr('account_tax_report_line_sales_18_base').formula).toBe('-base_18');
    expect(expr('account_tax_report_line_cg_purchases_import_tax').formula).toBe('import_tax');
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(0);
    expect(
      expressions.filter((expression) => expression.subformula === 'if_above(EUR(0))'),
    ).toHaveLength(2);
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(0);
    expect(expr('account_tax_report_line_cg_credit_tax').subformula).toBe('if_above(EUR(0))');
    expect(expr('account_tax_report_line_cg_to_pay_tax').subformula).toBe('if_above(EUR(0))');
    expect(expr('account_tax_report_line_cg_sales_base').subformula).toBeNull();
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(11);
    const bundleTags = new Set(CG_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'import_base',
      'import_tax',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(expr('account_tax_report_line_cg_credit_tax').references.lineCodes).toEqual([
      'CG_VAT_DEDUCT',
      'CG_SALES',
    ]);
    expect(expr('account_tax_report_line_cg_net_tag').references.lineCodes).toEqual([
      'CG_VAT_CREDIT',
      'CG_VAT_TO_PAY',
    ]);
  });

  test('no formula reads account codes in this report', () => {
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('the header keeps the XML configuration and no sequence is assigned', () => {
    expect(CG_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_cg',
      countryRef: 'base.cg',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      autoSequence: false,
      sequence: 0,
    });
    expect(CG_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fr: 'Déclaration TVA' });
    expect(CG_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_cg_balance',
        sequence: 0,
        name: { en_US: 'Base', fr: 'Base' },
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'account_tax_report_cg_tax',
        sequence: 0,
        name: { en_US: 'Tax', fr: 'Taxe' },
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
    expect(CG_TAX_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
  });

  test('the structural validation fails closed', () => {
    const line = CG_TAX_REPORT.lines.find((candidate) => candidate.expressions.length > 0);
    if (!line) throw new Error('no line with an expression');
    const broken = {
      ...CG_TAX_REPORT,
      lines: CG_TAX_REPORT.lines.map((candidate) =>
        candidate === line
          ? {
              ...candidate,
              expressions: [
                {
                  ...(candidate.expressions[0] as CgReportExpression),
                  references: { tags: [], lineCodes: ['NOT_A_LINE'], accountCodes: [] },
                },
                ...candidate.expressions.slice(1),
              ],
            }
          : candidate,
      ),
    };
    expect(() => validateCgTaxReport(broken)).toThrow(CgDataError);
    const duplicate = {
      ...CG_TAX_REPORT,
      lines: CG_TAX_REPORT.lines.map((candidate, index) =>
        index === 1 ? { ...candidate, code: CG_TAX_REPORT.lines[0]?.code ?? '' } : candidate,
      ),
    };
    expect(() => validateCgTaxReport(duplicate)).toThrow(CgDataError);
  });
});
