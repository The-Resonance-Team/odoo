import { describe, expect, test } from 'bun:test';

import {
  RS_TAG_NAMES,
  RS_TAX_REPORT,
  rsAggregationLineCodes,
  rsReportAggregationLineCodes,
  rsReportExpressions,
  rsReportLineByCode,
  rsReportLineByXmlid,
  rsReportTaxTagNames,
  rsTaxTagName,
  type RsReportExpression,
} from '@odoo/addon-l10n-rs';

const expressions = rsReportExpressions();
const byCode = (code: string): RsReportExpression => {
  const line = rsReportLineByCode(code);
  const expression = line?.expressions[0];
  if (!expression) throw new Error(`missing expression for ${code}`);
  return expression;
};

describe('RS VAT report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 24 lines, 17 expressions', () => {
    expect(RS_TAX_REPORT.columns).toHaveLength(1);
    expect(RS_TAX_REPORT.lines).toHaveLength(24);
    expect(expressions).toHaveLength(17);
    expect(expressions.filter((e) => e.engine === 'tax_tags')).toHaveLength(12);
    expect(expressions.filter((e) => e.engine === 'aggregation')).toHaveLength(5);
    expect(RS_TAX_REPORT.lines.filter((l) => l.code !== null)).toHaveLength(17);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(RS_TAX_REPORT.lines.map((l) => l.xmlid)).size).toBe(24);
    expect(new Set(RS_TAX_REPORT.lines.map((l) => l.code).filter(Boolean)).size).toBe(17);
    expect(new Set(expressions.map((e) => e.xmlid)).size).toBe(17);
    for (const line of RS_TAX_REPORT.lines) {
      expect(new Set(line.expressions.map((e) => e.label)).size).toBe(line.expressions.length);
    }
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const xmlids = new Set(RS_TAX_REPORT.lines.map((l) => l.xmlid));
    for (const line of RS_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(RS_TAX_REPORT.lines.filter((l) => l.parentXmlid === null)).toHaveLength(2);
    expect(RS_TAX_REPORT.sequence).toBe(10);
    expect(RS_TAX_REPORT.columns.map((c) => c.sequence)).toEqual([20]);
    expect(RS_TAX_REPORT.lines.map((l) => l.sequence)).toEqual(
      RS_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('hierarchy levels follow _compute_hierarchy_level around the explicit zeros', () => {
    const levels = RS_TAX_REPORT.lines.filter((l) => l.parentXmlid === null);
    expect(levels.map((l) => l.hierarchyLevel)).toEqual([0, 0]);
    expect(
      RS_TAX_REPORT.lines.filter((l) => l.parentXmlid !== null && l.code === null),
    ).toHaveLength(5);
    expect(
      RS_TAX_REPORT.lines
        .filter((l) => l.parentXmlid !== null && l.code === null)
        .every((l) => l.hierarchyLevel === 3),
    ).toBe(true);
    expect(
      RS_TAX_REPORT.lines.filter((l) => l.code !== null).every((l) => l.hierarchyLevel === 5),
    ).toBe(true);
    expect(rsReportLineByXmlid('tax_report_title_VAT')?.hierarchyLevel).toBe(0);
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(RS_TAX_REPORT.lines.filter((l) => l.foldability === 'never_unfolded')).toHaveLength(5);
    expect(RS_TAX_REPORT.lines.filter((l) => l.foldability === 'always_unfolded')).toHaveLength(19);
    for (const line of RS_TAX_REPORT.lines) {
      const aggregates = line.expressions.some(
        (e) => e.engine === 'aggregation' || e.engine === 'external',
      );
      const hasChildren = RS_TAX_REPORT.lines.some((l) => l.parentXmlid === line.xmlid);
      expect(line.foldability).toBe(
        hasChildren ? 'always_unfolded' : aggregates ? 'never_unfolded' : 'always_unfolded',
      );
    }
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(byCode('c001').formula).toBe('-001');
    expect(byCode('c005').formula).toBe(
      'c001.balance + c002.balance + c003.balance + c004.balance',
    );
    expect(byCode('c009').formula).toBe('c006.balance + c007.balance + c008.balance');
    expect(byCode('c103').formula).toBe('-103');
    expect(byCode('c105').formula).toBe('c103.balance + c104.balance');
    expect(byCode('c109').formula).toBe('c106.balance + c107.balance + c108.balance');
    expect(byCode('c110').formula).toBe('c105.balance - c109.balance');
  });

  test('expressions keep the Odoo defaults the XML does not set', () => {
    expect(expressions.every((e) => e.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((e) => e.subformula === null)).toBe(true);
    expect(expressions.every((e) => e.carryoverTarget === null)).toBe(true);
    expect(RS_TAX_REPORT.columns[0]?.figureType).toBe('monetary');
  });

  test('references name exactly what each formula reads', () => {
    expect(byCode('c001').references).toEqual({ tags: ['001'], lineCodes: [], accountCodes: [] });
    expect(byCode('c110').references.lineCodes).toEqual(['c105', 'c109']);
    expect(byCode('c005').references.lineCodes).toEqual(['c001', 'c002', 'c003', 'c004']);
    expect(expressions.every((e) => e.references.accountCodes.length === 0)).toBe(true);
    const reportTags = rsReportTaxTagNames();
    expect(reportTags).toHaveLength(12);
    expect([...reportTags].sort()).toEqual([...RS_TAG_NAMES].sort());
    for (const tag of reportTags) expect(RS_TAG_NAMES).toContain(tag);
    const aggregationCodes = rsReportAggregationLineCodes();
    for (const code of aggregationCodes) expect(rsReportLineByCode(code)).not.toBeNull();
  });

  test('the tag and aggregation parsers mirror the Odoo regexes', () => {
    expect(rsTaxTagName('-001')).toBe('001');
    expect(rsTaxTagName('--001')).toBe('001');
    expect(rsTaxTagName('001')).toBe('001');
    expect(rsAggregationLineCodes('c001.balance + c002.balance')).toEqual(['c001', 'c002']);
    expect(rsAggregationLineCodes('(c105.balance - c109.balance) * 2')).toEqual(['c105', 'c109']);
    expect(rsAggregationLineCodes('c001.balance / c001.other + 1.5')).toEqual(['c001']);
  });

  test('the header keeps the XML configuration', () => {
    expect(RS_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report_vat',
      countryRef: 'base.rs',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(RS_TAX_REPORT.name).toEqual({
      en_US: 'VAT Report',
      sr_Latn: 'Izveštaj o PDV-u',
    });
    expect(RS_TAX_REPORT.columns[0]).toEqual({
      xmlid: 'tax_report_vat_balance',
      sequence: 20,
      name: { en_US: 'Balance', sr_Latn: 'Balans' },
      expressionLabel: 'balance',
      figureType: 'monetary',
    });
  });
});
