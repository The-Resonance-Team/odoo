import { describe, expect, test } from 'bun:test';

import {
  RO_TAG_NAMES,
  RO_VAT_REPORT,
  roReportAggregationLineCodes,
  roReportExpressions,
  roReportLineByCode,
  roReportTagReferences,
  type RoReportExpression,
} from '@odoo/addon-l10n-ro';

const expressions = roReportExpressions();
const byXmlid = new Map(expressions.map((expression) => [expression.xmlid, expression]));
const expr = (xmlid: string): RoReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly RoReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('RO VAT report D300 structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 84 lines, 84 expressions', () => {
    expect(RO_VAT_REPORT.xmlid).toBe('tax_report');
    expect(RO_VAT_REPORT.countryRef).toBe('base.ro');
    expect(RO_VAT_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(RO_VAT_REPORT.allowForeignVat).toBe(true);
    expect(RO_VAT_REPORT.availabilityCondition).toBe('country');
    expect(RO_VAT_REPORT.columns).toHaveLength(1);
    expect(RO_VAT_REPORT.lines).toHaveLength(84);
    expect(expressions).toHaveLength(84);
    expect(byEngine('tax_tags')).toHaveLength(66);
    expect(byEngine('aggregation')).toHaveLength(18);
  });

  test('every line and expression is represented exactly once', () => {
    expect(new Set(RO_VAT_REPORT.lines.map((line) => line.xmlid)).size).toBe(84);
    expect(new Set(RO_VAT_REPORT.lines.map((line) => line.code)).size).toBe(84);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(84);
    for (const line of RO_VAT_REPORT.lines) {
      expect(new Set(line.expressions.map((expression) => expression.label)).size).toBe(
        line.expressions.length,
      );
    }
    expect(RO_VAT_REPORT.lines.filter((line) => line.expressions.length === 0)).toHaveLength(0);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    const lineXmlids = new Set(RO_VAT_REPORT.lines.map((line) => line.xmlid));
    for (const line of RO_VAT_REPORT.lines) {
      if (line.parentXmlid !== null) expect(lineXmlids.has(line.parentXmlid)).toBe(true);
      for (const child of line.childXmlids) expect(lineXmlids.has(child)).toBe(true);
    }
    expect(RO_VAT_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(20);
    expect(RO_VAT_REPORT.sequence).toBe(10);
    expect(RO_VAT_REPORT.columns.map((column) => column.sequence)).toEqual([20]);
    expect(RO_VAT_REPORT.lines.map((line) => line.sequence)).toEqual(
      RO_VAT_REPORT.lines.map((_, index) => 30 + index * 10),
    );
    expect(RO_VAT_REPORT.lines[RO_VAT_REPORT.lines.length - 1]?.sequence).toBe(860);
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    expect([...new Set(RO_VAT_REPORT.lines.map((line) => line.hierarchyLevel))].sort()).toEqual([
      1, 3, 5,
    ]);
    const byXmlidLine = new Map(RO_VAT_REPORT.lines.map((line) => [line.xmlid, line]));
    for (const line of RO_VAT_REPORT.lines) {
      if (line.parentXmlid === null) {
        expect(line.hierarchyLevel).toBe(1);
        continue;
      }
      const parent = byXmlidLine.get(line.parentXmlid);
      if (!parent) throw new Error(`missing parent ${line.parentXmlid}`);
      expect(line.hierarchyLevel).toBe(
        parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2),
      );
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    const parents = new Set(
      RO_VAT_REPORT.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
    );
    for (const line of RO_VAT_REPORT.lines) {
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
      RO_VAT_REPORT.lines.filter((line) => line.foldability === 'never_unfolded'),
    ).toHaveLength(6);
  });

  test('formulas are verbatim, including sign and spacing', () => {
    expect(expr('account_tax_report_ro_baza_rd1_tag').formula).toBe('-01 - TAX BASE');
    expect(expr('account_tax_report_ro_baza_intracom_eu_balance').formula).toBe(
      'tax_ro_baza_rd1.balance + tax_ro_baza_rd2.balance + tax_ro_baza_rd3.balance + tax_ro_baza_rd4.balance + tax_ro_baza_rd5.balance + tax_ro_baza_rd6.balance + tax_ro_baza_rd7.balance + tax_ro_baza_rd8.balance',
    );
    for (const expression of expressions) {
      expect(expression.dateScope).toBe('strict_range');
      expect(expression.subformula).toBeNull();
      expect(expression.carryoverTarget).toBeNull();
    }
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      const normalized = expression.formula.trim().replace(/\s+/g, ' ');
      expect(expression.references.tags).toEqual([normalized.replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
      expect(expression.references.accountCodes).toEqual([]);
    }
    expect(roReportTagReferences()).toHaveLength(66);
  });

  test('every tax-bundle tag is read by the report', () => {
    const reportTags = new Set(roReportTagReferences());
    const missing = RO_TAG_NAMES.filter((tag) => !reportTags.has(tag));
    expect(missing).toEqual([]);
    // The report also reads tags no tax in this addon carries.
    expect([...reportTags].filter((tag) => !RO_TAG_NAMES.includes(tag))).toHaveLength(25);
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = new Set(RO_VAT_REPORT.lines.map((line) => line.code));
    expect(roReportAggregationLineCodes()).toHaveLength(65);
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.tags).toEqual([]);
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
    const codes2 = roReportLineByCode('tax_ro_baza_rd1');
    expect(codes2?.xmlid).toBe('account_tax_report_ro_baza_rd1');
    expect(roReportLineByCode('missing')).toBeUndefined();
  });
});
