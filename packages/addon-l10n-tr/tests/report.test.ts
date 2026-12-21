import { describe, expect, test } from 'bun:test';

import {
  TR_KDV_REPORT,
  TR_STAMP_TAX_REPORT,
  TR_TAG_NAMES,
  TR_TAX_REPORTS,
  trReportExpressions,
  type TrReportExpression,
} from '../index';

const kdvExpressions = trReportExpressions(TR_KDV_REPORT);
const stampExpressions = trReportExpressions(TR_STAMP_TAX_REPORT);
const byXmlid = (expressions: readonly TrReportExpression[], xmlid: string): TrReportExpression => {
  const found = expressions.find((expression) => expression.xmlid === xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};

describe('TR KDV report structure (account_tax_report_data.xml)', () => {
  test('pins the XML counts: 2 columns, 36 lines, 50 expressions', () => {
    expect(TR_TAX_REPORTS).toHaveLength(2);
    expect(TR_KDV_REPORT.xmlid).toBe('turkey_tax_report');
    expect(TR_KDV_REPORT.columns).toHaveLength(2);
    expect(TR_KDV_REPORT.lines).toHaveLength(36);
    expect(kdvExpressions).toHaveLength(50);
    expect(kdvExpressions.filter((expression) => expression.engine === 'tax_tags')).toHaveLength(
      43,
    );
    expect(kdvExpressions.filter((expression) => expression.engine === 'aggregation')).toHaveLength(
      7,
    );
  });

  test('keeps the report header the XML sets', () => {
    expect(TR_KDV_REPORT.name).toEqual({ en_US: 'Tax Report', tr_TR: 'Vergi Raporu' });
    expect(TR_KDV_REPORT.countryRef).toBe('base.tr');
    expect(TR_KDV_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(TR_KDV_REPORT.allowForeignVat).toBe(true);
    expect(TR_KDV_REPORT.availabilityCondition).toBe('country');
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(TR_KDV_REPORT.lines.map((line) => line.xmlid));
    for (const line of TR_KDV_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(TR_KDV_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(7);
    expect(TR_KDV_REPORT.sequence).toBe(10);
    expect(TR_KDV_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(TR_KDV_REPORT.columns.map((column) => column.expressionLabel)).toEqual(['base', 'tax']);
    expect(TR_KDV_REPORT.lines.map((line) => line.sequence)).toEqual(
      TR_KDV_REPORT.lines.map((_, index) => 40 + index * 10),
    );
    expect(TR_KDV_REPORT.lines.find((line) => line.code === 'PUR_WH_10')?.hierarchyLevel).toBe(0);
    expect(TR_KDV_REPORT.lines.find((line) => line.xmlid === 'purchases_wh')?.hierarchyLevel).toBe(
      0,
    );
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      TR_KDV_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of TR_KDV_REPORT.lines) {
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
      TR_KDV_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(29);
    expect(
      TR_KDV_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(7);
  });

  test('formulas are verbatim, including sign, newlines and spacing', () => {
    const totalNetVat = TR_KDV_REPORT.lines.find((line) => line.code === 'TOTAL_NET_VAT');
    expect(totalNetVat?.expressions[0]?.formula).toBe(
      '(SAL_1.tax + SAL_10.tax + SAL_20.tax) -\n                                                      (PUR_0.tax + PUR_1.tax + PUR_10.tax + PUR_20.tax)',
    );
    expect(byXmlid(kdvExpressions, 'sales_vat_expression_0_balance').formula).toBe('-SAL_BASE_0');
    expect(byXmlid(kdvExpressions, 'purchases_wh_expression_2_tax').formula).toBe(
      '-PUR_20_TAX_2_10',
    );
    expect(kdvExpressions.every((expression) => expression.subformula === null)).toBe(true);
    expect(kdvExpressions.every((expression) => expression.dateScope === 'strict_range')).toBe(
      true,
    );
  });

  test('tax_tags references name exactly the TR repartition tags', () => {
    for (const expression of kdvExpressions.filter((e) => e.engine === 'tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(kdvExpressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(43);
    for (const tag of tags) expect(TR_TAG_NAMES).toContain(tag);
    const allTags = new Set(
      [...kdvExpressions, ...stampExpressions].flatMap((expression) => expression.references.tags),
    );
    expect(allTags.size).toBe(55);
    expect([...allTags].sort()).toEqual([...TR_TAG_NAMES].sort());
  });

  test('aggregation references resolve to KDV report line codes', () => {
    const lineCodes = new Set(
      TR_KDV_REPORT.lines.flatMap((line) => (line.code ? [line.code] : [])),
    );
    for (const expression of kdvExpressions.filter((e) => e.engine === 'aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
      expect(expression.references.tags).toEqual([]);
    }
    expect(byXmlid(kdvExpressions, 'net_vat_expression_total').references.lineCodes).toEqual([
      'SAL_1',
      'SAL_10',
      'SAL_20',
      'PUR_0',
      'PUR_1',
      'PUR_10',
      'PUR_20',
    ]);
  });
});

describe('TR stamp tax report structure (account_tax_report_stamp_tax.xml)', () => {
  test('pins the XML counts and the restarted auto_sequence', () => {
    expect(TR_STAMP_TAX_REPORT.xmlid).toBe('stamp_tax_report');
    expect(TR_STAMP_TAX_REPORT.name).toEqual({
      en_US: 'Stamp Tax Report',
      tr_TR: 'Damga Vergisi Raporu',
    });
    expect(TR_STAMP_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    expect(TR_STAMP_TAX_REPORT.lines).toHaveLength(10);
    expect(TR_STAMP_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      TR_STAMP_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
    expect(trReportExpressions(TR_STAMP_TAX_REPORT)).toHaveLength(16);
  });

  test('stamp tax leaves and totals keep their tax_tags and aggregation formulas', () => {
    expect(byXmlid(stampExpressions, 'stamp_tax_sale_line_0948_base').formula).toBe('-1_B');
    expect(byXmlid(stampExpressions, 'stamp_tax_sale_line_0948_tax').formula).toBe('-1_T');
    const totals = TR_STAMP_TAX_REPORT.lines.filter(
      (line) => line.code === null && line.expressions.length > 0,
    );
    expect(totals).toHaveLength(2);
    expect(totals.map((line) => line.hierarchyLevel)).toEqual([1, 1]);
    expect(totals.flatMap((line) => line.expressions.map((e) => e.references.lineCodes))).toEqual([
      ['1STMP', '2STMP', '3STMP'],
      ['1STMP', '2STMP', '3STMP'],
      ['4STMP', '5STMP', '6STMP'],
      ['4STMP', '5STMP', '6STMP'],
    ]);
  });
});
