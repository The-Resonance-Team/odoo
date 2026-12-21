import { describe, expect, test } from 'bun:test';

import {
  CD_TAG_NAMES,
  CD_TAX_REPORT,
  CdDataError,
  validateCdTaxReport,
  type CdReportExpression,
} from '@odoo/addon-l10n-cd';

const expressions: readonly CdReportExpression[] = CD_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(CD_TAX_REPORT.lines.map((line) => line.code));
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): CdReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly CdReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('CD VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 48 lines, 48 expressions', () => {
    expect(CD_TAX_REPORT.columns).toHaveLength(1);
    expect(CD_TAX_REPORT.lines).toHaveLength(48);
    expect(expressions).toHaveLength(48);
    expect(byEngine('aggregation')).toHaveLength(17);
    expect(byEngine('tax_tags')).toHaveLength(24);
    expect(byEngine('external')).toHaveLength(7);
    expect(byEngine('text')).toHaveLength(0);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(CD_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(48);
    expect(new Set(CD_TAX_REPORT.lines.map((line) => line.code)).size).toBe(48);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(48);
    for (const line of CD_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(
      CD_TAX_REPORT.lines.filter((line) => line.expressions.length === 0).map((line) => line.code),
    ).toEqual(['CD_SALES', 'CD_IMP_SERVICE', 'CD_DEDUCTIBLE', 'CD_TAX_CALC']);
    expect(
      CD_TAX_REPORT.lines
        .filter((line) => line.expressions.length > 1)
        .map((line) => [line.code, line.expressions.length]),
    ).toEqual([
      ['CD_GOODS_BASE', 3],
      ['CD_REPORT_CREDIT', 2],
      ['CD_CREDIT_REPORTABLE', 2],
    ]);
  });

  test('the line tree is complete and hierarchy levels follow the precompute', () => {
    const lineXmlids = new Set(CD_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of CD_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(CD_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(5);
    // The XML sets hierarchy_level 0 on top-level lines; children are computed
    // +3 below a level-0 parent and +2 below any other.
    expect(CD_TAX_REPORT.lines.find((line) => line.code === 'CD_TAXABLE')?.hierarchyLevel).toBe(3);
    expect(CD_TAX_REPORT.lines.find((line) => line.code === 'CD_GOODS_BASE')?.hierarchyLevel).toBe(
      5,
    );
    expect(Math.max(...CD_TAX_REPORT.lines.map((line) => line.hierarchyLevel))).toBe(5);
    expect(
      CD_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 0).map((line) => line.code),
    ).toEqual(['CD_SALES', 'CD_IMP_SERVICE', 'CD_DEDUCTIBLE', 'CD_REGU', 'CD_TAX_CALC']);
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      CD_TAX_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of CD_TAX_REPORT.lines) {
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
      CD_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(33);
    expect(
      CD_TAX_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(15);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_line_cd_sales_taxable_balance').formula).toBe(
      'CD_GOODS_BASE.balance + CD_SERVICES_BASE.balance + CD_GOODS_SELF_BASE.balance + CD_SERVICES_SELF_BASE.balance + CD_PM.balance + CD_EXPORT.balance + CD_EXEMPT.balance + CD_NON_IMPOSABLE.balance',
    );
    expect(expr('account_tax_report_line_cd_tax_calculation_to_pay_balance').formula).toBe(
      'CD_TAX.balance + CD_IMP_SERVICE_TAX.balance + CD_REPAYMENTS.balance + CD_RECOVERY.balance - CD_DEDUCTIBLE_AMOUNT.balance - CD_ADD_DEDUCTION.balance - CD_MINING.balance - CD_PM_TAX.balance',
    );
    expect(expr('account_tax_report_line_cd_sales_taxable_goods_balance_sale').formula).toBe(
      '-CD_1a',
    );
    expect(expr('account_tax_report_line_cd_sales_taxable_goods_balance_purchase').formula).toBe(
      'CD_1a_rc',
    );
    expect(expr('account_tax_report_line_cd_deductible_report_balance').formula).toBe(
      'CD_REPORT_CREDIT._applied_carryover_balance',
    );
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expr('account_tax_report_line_cd_deductible_report_balance_carryover').dateScope).toBe(
      'previous_return_period',
    );
    expect(
      expressions.filter((expression) => expression.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(
      expressions.filter((expression) => expression.subformula === 'if_above(CDF(0))'),
    ).toHaveLength(3);
    expect(expressions.filter((expression) => expression.subformula === 'editable')).toHaveLength(
      6,
    );
    expect(expressions.filter((expression) => expression.carryoverTarget !== null)).toHaveLength(1);
    expect(
      expr('account_tax_report_line_cd_calculation_credit_reportable_carryover').carryoverTarget,
    ).toBe('CD_REPORT_CREDIT._applied_carryover_balance');
    // carryover_target eval="False" is stored as no target.
    expect(
      expr('account_tax_report_line_cd_calculation_credit_reportable_balance').carryoverTarget,
    ).toBeNull();
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(24);
    const bundleTags = new Set(CD_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual([
      'CD_10c',
      'CD_10d',
      'CD_13e',
      'CD_13f',
      'CD_14e',
      'CD_14f',
    ]);
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(
      expr('account_tax_report_line_cd_deductible_deductible_amount_balance').references.lineCodes,
    ).toEqual(['CD_TOTAL_DEDUCTIBLE', 'CD_REPORT_CREDIT']);
  });

  test('no formula reads account codes in this report', () => {
    for (const expression of expressions) expect(expression.references.accountCodes).toEqual([]);
  });

  test('the header keeps the XML configuration and no sequence is assigned', () => {
    expect(CD_TAX_REPORT).toMatchObject({
      xmlid: 'account_tax_report_cd',
      countryRef: 'base.cd',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      autoSequence: false,
      sequence: 0,
    });
    expect(CD_TAX_REPORT.name).toEqual({ en_US: 'VAT Report', fr: 'Déclaration TVA' });
    expect(CD_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'account_tax_report_cd_balance',
        sequence: 0,
        name: { en_US: 'Balance', fr: 'Solde' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
    expect(CD_TAX_REPORT.lines.every((line) => line.sequence === 0)).toBe(true);
  });

  test('the structural validation fails closed', () => {
    const line = CD_TAX_REPORT.lines.find((candidate) => candidate.expressions.length > 0);
    if (!line) throw new Error('no line with an expression');
    const broken = {
      ...CD_TAX_REPORT,
      lines: CD_TAX_REPORT.lines.map((candidate) =>
        candidate === line
          ? {
              ...candidate,
              expressions: [
                {
                  ...(candidate.expressions[0] as CdReportExpression),
                  references: { tags: [], lineCodes: ['NOT_A_LINE'], accountCodes: [] },
                },
                ...candidate.expressions.slice(1),
              ],
            }
          : candidate,
      ),
    };
    expect(() => validateCdTaxReport(broken)).toThrow(CdDataError);
    const duplicate = {
      ...CD_TAX_REPORT,
      lines: CD_TAX_REPORT.lines.map((candidate, index) =>
        index === 1 ? { ...candidate, code: CD_TAX_REPORT.lines[0]?.code ?? '' } : candidate,
      ),
    };
    expect(() => validateCdTaxReport(duplicate)).toThrow(CdDataError);
  });
});
