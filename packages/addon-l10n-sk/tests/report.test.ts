import { describe, expect, test } from 'bun:test';

import {
  SK_REPORT_COUNTS,
  SK_TAX_REPORT,
  skReportAncestors,
  skReportLine,
  type SkReportLine,
} from '@odoo/addon-l10n-sk';

const byXmlid = new Map(SK_TAX_REPORT.lines.map((line) => [line.xmlid, line]));
const lineFor = (xmlid: string): SkReportLine => {
  const line = byXmlid.get(xmlid);
  if (!line) throw new Error(`missing line ${xmlid}`);
  return line;
};

describe('SK VAT return structure (l10n_sk data/tax_report.xml)', () => {
  test('pins the report metadata and counts', () => {
    expect(SK_TAX_REPORT.xmlid).toBe('l10n_sk_vat_report');
    expect(SK_TAX_REPORT.name.en_US).toBe('Slovakia VAT Return (DPHv25)');
    expect(SK_TAX_REPORT.countryRef).toBe('base.sk');
    expect(SK_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(SK_TAX_REPORT.availabilityCondition).toBe('country');
    expect(SK_TAX_REPORT.columns.map((column) => column.expressionLabel)).toEqual(['base', 'vat']);
    expect(SK_TAX_REPORT.columns[0]?.name).toEqual({ en_US: 'Base', sk: 'Základ dane' });
    expect(SK_REPORT_COUNTS).toEqual({
      columns: 2,
      lines: 72,
      expressions: 75,
      taxTagExpressions: 58,
      aggregationExpressions: 12,
      externalExpressions: 5,
    });
  });

  test('parents resolve and precede their children', () => {
    const seen = new Set<string>();
    for (const line of SK_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) {
        expect(byXmlid.has(line.parentXmlid)).toBe(true);
        expect(seen.has(line.parentXmlid)).toBe(true);
      }
      seen.add(line.xmlid);
    }
  });

  test('hierarchy levels follow _compute_hierarchy_level', () => {
    for (const line of SK_TAX_REPORT.lines) {
      const hasChildren = SK_TAX_REPORT.lines.some((other) => other.parentXmlid === line.xmlid);
      if (hasChildren) {
        // Section lines set the level explicitly (0 at the top, 1 below).
        expect(line.hierarchyLevel).toBe(line.parentXmlid === null ? 0 : 1);
        continue;
      }
      const parent = line.parentXmlid === null ? null : byXmlid.get(line.parentXmlid);
      const expected = parent ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2) : 1;
      expect(line.hierarchyLevel).toBe(expected);
    }
    expect(lineFor('sk_ops_out').hierarchyLevel).toBe(0);
    expect(lineFor('sk_ops_out_dom_sale').hierarchyLevel).toBe(1);
    expect(lineFor('sk_ops_out_dom_sale_01_02').hierarchyLevel).toBe(3);
  });

  test('foldability follows _compute_foldability', () => {
    for (const line of SK_TAX_REPORT.lines) {
      const hasChildren = SK_TAX_REPORT.lines.some((other) => other.parentXmlid === line.xmlid);
      const expected = hasChildren
        ? 'always_unfolded'
        : line.expressions.some(
              (expression) =>
                expression.engine === 'aggregation' || expression.engine === 'external',
            )
          ? 'never_unfolded'
          : 'always_unfolded';
      expect(line.foldability).toBe(expected);
    }
  });

  test('codes are unique and aggregation formulas only read known lines', () => {
    const codes = SK_TAX_REPORT.lines.map((line) => line.code).filter((code) => code !== null);
    expect(new Set(codes).size).toBe(codes.length);
    const known = new Set(codes);
    for (const line of SK_TAX_REPORT.lines) {
      for (const expression of line.expressions) {
        for (const code of expression.references.lineCodes) expect(known.has(code)).toBe(true);
      }
    }
  });

  test('tax tag references are exactly the tags of the tax bundle', () => {
    const reportTags = new Set(
      SK_TAX_REPORT.lines.flatMap((line) =>
        line.expressions.flatMap((expression) => expression.references.tags),
      ),
    );
    // The tax bundle's 58 tag names are asserted in bundle.test.ts.
    expect(reportTags.size).toBe(58);
    for (const tag of reportTags) expect(tag.startsWith('-')).toBe(false);
  });

  test('pins the aggregation and external expressions', () => {
    const total17 = lineFor('sk_total_17').expressions[0];
    expect(total17?.engine).toBe('aggregation');
    expect(total17?.formula).toContain('sk_01.vat');
    expect(total17?.subformula).toBe('round(2)');
    expect(total17?.references.lineCodes).toContain('sk_11e');

    const final32 = lineFor('sk_final_32').expressions;
    expect(final32.map((expression) => expression.label)).toEqual(['calcul', 'vat']);
    expect(final32[1]?.subformula).toBe('if_above(EUR(0))');
    expect(lineFor('sk_final_33').expressions[0]?.subformula).toBe('if_below(EUR(0))');

    const external = lineFor('sk_additional_ops_30').expressions[0];
    expect(external?.engine).toBe('external');
    expect(external?.formula).toBe('sum');
    expect(external?.subformula).toBe('editable;rounding=2');
  });

  test('ancestors walk to the section line', () => {
    const ancestors = skReportAncestors(lineFor('sk_ops_out_dom_sale_01_02'));
    expect(ancestors.map((line) => line.xmlid)).toEqual(['sk_ops_out_dom_sale', 'sk_ops_out']);
    expect(skReportAncestors(lineFor('sk_ops_out'))).toEqual([]);
  });

  test('translated names keep the Slovak text', () => {
    expect(lineFor('sk_total_17').name).toEqual({
      en_US: '17 - Total VAT',
      sk: '17 - Daň celkom',
    });
    expect(skReportLine('sk_total_17')?.code).toBe('sk_17');
    expect(skReportLine('sk_ops_out')?.code).toBeNull();
  });
});
