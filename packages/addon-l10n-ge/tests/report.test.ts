import { describe, expect, test } from 'bun:test';

import {
  GE_TAG_NAMES,
  GE_TAX_REPORT,
  type GeReportExpression,
  type GeReportLine,
} from '@odoo/addon-l10n-ge';

const lines: readonly GeReportLine[] = GE_TAX_REPORT.lines;
const expressions: readonly GeReportExpression[] = lines.flatMap((line) => line.expressions);
const byXmlid = new Map(
  expressions.flatMap((expression) =>
    expression.xmlid === null ? [] : [[expression.xmlid, expression] as const],
  ),
);
const expr = (xmlid: string): GeReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly GeReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('GE VAT Report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 columns, 42 lines, 67 expressions', () => {
    expect(GE_TAX_REPORT.xmlid).toBe('tax_report_ge');
    expect(GE_TAX_REPORT.name).toBe('VAT Report');
    expect(GE_TAX_REPORT.countryRef).toBe('base.ge');
    expect(GE_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(GE_TAX_REPORT.allowForeignVat).toBe(true);
    expect(GE_TAX_REPORT.availabilityCondition).toBe('country');
    expect(GE_TAX_REPORT.columns).toHaveLength(2);
    expect(lines).toHaveLength(42);
    expect(expressions).toHaveLength(67);
    expect(byEngine('tax_tags')).toHaveLength(55);
    expect(byEngine('aggregation')).toHaveLength(10);
    expect(byEngine('external')).toHaveLength(2);
  });

  test('columns are Base and Tax', () => {
    expect(GE_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_base',
        sequence: 20,
        name: 'Base',
        expressionLabel: 'base',
        figureType: 'monetary',
      },
      {
        xmlid: 'tax_report_tax',
        sequence: 30,
        name: 'Tax',
        expressionLabel: 'tax',
        figureType: 'monetary',
      },
    ]);
  });

  test('every line and expression is represented exactly once with unique codes', () => {
    expect(new Set(lines.map((line) => line.xmlid)).size).toBe(42);
    expect(new Set(expressions.map((expression) => expression.xmlid)).size).toBe(67);
    const codes = lines.flatMap((line) => (line.code === null ? [] : [line.code]));
    expect(codes).toHaveLength(38);
    expect(new Set(codes).size).toBe(38);
    expect(lines.filter((line) => line.code === null).map((line) => line.xmlid)).toEqual([
      'tax_report_line_taxable_supplies',
      'tax_report_line_reverse_charge',
      'tax_report_line_deductible_vat',
      'tax_report_line_net_vat',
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
    expect(lines.filter((line) => line.parentXmlid === null)).toHaveLength(4);
    expect(lines.filter((line) => line.parentXmlid !== null)).toHaveLength(38);
    expect(lines[0]?.xmlid).toBe('tax_report_line_taxable_supplies');
    expect(lines.at(-1)?.xmlid).toBe('tax_report_line_net_vat_payable');
  });

  test('hierarchy levels are the XML values', () => {
    const count = (level: number) => lines.filter((line) => line.hierarchyLevel === level).length;
    expect([count(0), count(3), count(4), count(5)]).toEqual([4, 36, 1, 1]);
    expect(
      lines.find((line) => line.xmlid === 'tax_report_line_special_scheme')?.hierarchyLevel,
    ).toBe(5);
    expect(
      lines.find((line) => line.xmlid === 'tax_report_line_building_repairs')?.hierarchyLevel,
    ).toBe(4);
  });

  test('the auto_sequence counter runs 10-1120', () => {
    expect(GE_TAX_REPORT.sequence).toBe(10);
    expect(GE_TAX_REPORT.columns.map((column) => column.sequence)).toEqual([20, 30]);
    const sequences = [
      ...lines.map((line) => line.sequence),
      ...expressions.map((expression) => expression.sequence),
    ].sort((left, right) => left - right);
    expect(sequences).toEqual(Array.from({ length: 109 }, (_, index) => 40 + index * 10));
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
    expect(lines.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(36);
    expect(lines.filter((line) => line.foldability === 'never_unfolded')).toHaveLength(6);
  });

  test('tax_tags references strip every leading dash', () => {
    expect(expr('tax_report_line_standard_supplies_base').formula).toBe('-1(B)');
    expect(expr('tax_report_line_standard_supplies_base').references.tags).toEqual(['1(B)']);
    expect(expr('tax_report_line_reverse_charge_non_resident_base').references.tags).toEqual([
      '21(B)',
    ]);
    expect(expr('tax_report_line_reverse_charge_non_resident_tax').formula).toBe('-21(T)');
    expect(expr('tax_report_line_reverse_charge_non_resident_tax').references.tags).toEqual([
      '21(T)',
    ]);
    expect(
      byEngine('tax_tags').every((expression) => expression.references.tags.length === 1),
    ).toBe(true);
  });

  test('aggregation references are the line codes of each term', () => {
    expect(expr('tax_report_line_net_vat_payable_base').formula).toBe('ge_34.base-ge_003.base');
    expect(expr('tax_report_line_net_vat_payable_base').references.lineCodes).toEqual([
      'ge_34',
      'ge_003',
    ]);
    expect(expr('tax_report_line_total_output_vat_tax').references.lineCodes).toEqual([
      'ge_001',
      'ge_002',
    ]);
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
    }
  });

  test('external expressions keep their literal sum and editable subformula', () => {
    const external = byEngine('external');
    expect(external.map((expression) => expression.xmlid)).toEqual([
      'tax_report_line_deductible_vat_rc_mechanism_base',
      'tax_report_line_deductible_vat_rc_mechanism_tax',
    ]);
    for (const expression of external) {
      expect(expression.formula).toBe('sum');
      expect(expression.subformula).toBe('editable');
      expect(expression.figureType).toBe('monetary');
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
    expect(expressions.filter((expression) => expression.figureType !== null)).toHaveLength(2);
    expect(expressions.filter((expression) => expression.subformula !== null)).toHaveLength(2);
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.carryoverTarget === null)).toBe(true);
  });

  test('the report reads two tags no GE tax defines, and misses none', () => {
    expect(GE_TAX_REPORT.reportOnlyTags).toEqual(['26(B)', '26(T)']);
    expect(GE_TAX_REPORT.bundleOnlyTags).toEqual([]);
    const referenced = new Set(expressions.flatMap((expression) => expression.references.tags));
    for (const tag of GE_TAG_NAMES) expect(referenced.has(tag)).toBe(true);
    expect(
      expr('tax_report_line_deductible_vat_import_tax_authority_base').references.tags,
    ).toEqual(['26(B)']);
  });
});
