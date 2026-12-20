import { describe, expect, test } from 'bun:test';

import {
  GR_TAG_NAMES,
  GR_TAX_REPORT,
  grReportLineCodes,
  grReportTagNames,
  type GrReportLine,
} from '@odoo/addon-l10n-gr';

const line = (xmlid: string): GrReportLine => {
  const found = GR_TAX_REPORT.lines.find((candidate) => candidate.xmlid === xmlid);
  if (!found) throw new Error(`missing line ${xmlid}`);
  return found;
};

describe('GR tax report structure (l10n_gr account_tax_report_data.xml)', () => {
  test('report header: Greek tax report variant of the generic tax report', () => {
    expect(GR_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      module: 'l10n_gr',
      name: { en_US: 'Tax Report', el_GR: 'Φορολογική έκθεση' },
      countryRef: 'base.gr',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(GR_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', el_GR: 'Υπόλοιπο' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
  });

  test('64 lines get Odoo auto_sequence 30..660 in document order', () => {
    expect(GR_TAX_REPORT.lines).toHaveLength(64);
    expect(GR_TAX_REPORT.lines.map((l) => l.sequence)).toEqual(
      Array.from({ length: 64 }, (_, index) => 30 + index * 10),
    );
    expect(GR_TAX_REPORT.lines.filter((l) => l.parentXmlid === null)).toHaveLength(3);
    const positions = new Map(GR_TAX_REPORT.lines.map((l) => [l.xmlid, l.sequence]));
    for (const l of GR_TAX_REPORT.lines) {
      if (l.parentXmlid !== null) {
        expect(positions.has(l.parentXmlid)).toBe(true);
        expect(positions.get(l.parentXmlid)!).toBeLessThan(l.sequence);
      }
    }
  });

  test('hierarchy levels: explicit XML values and the Odoo compute for the rest', () => {
    expect(line('l10n_gr_tr_table_B').hierarchyLevel).toBe(0);
    expect(line('l10n_gr_tr_section_a')).toMatchObject({
      hierarchyLevel: 1,
      parentXmlid: 'l10n_gr_tr_table_B',
    });
    expect(line('l10n_gr_tr_301')).toMatchObject({
      hierarchyLevel: 3,
      parentXmlid: 'l10n_gr_tr_section_a',
      code: 'l10n_gr_301',
    });
    // 430 has no XML level: top-level computes 1.
    expect(line('l10n_gr_tr_430').hierarchyLevel).toBe(1);
    expect(line('l10n_gr_tr_table_C').hierarchyLevel).toBe(0);
    expect(GR_TAX_REPORT.lines.filter((l) => l.hierarchyLevel === 0)).toHaveLength(2);
  });

  test('foldability: children unfold, aggregation/external lines do not', () => {
    expect(line('l10n_gr_tr_section_a').foldability).toBe('always_unfolded');
    expect(line('l10n_gr_tr_301').foldability).toBe('never_unfolded');
    expect(line('l10n_gr_tr_331').foldability).toBe('always_unfolded');
    expect(line('l10n_gr_tr_430').foldability).toBe('never_unfolded');
  });

  test('73 XML expressions plus 7 aggregation_formula shortcuts = 80 effective', () => {
    const expressions = GR_TAX_REPORT.lines.flatMap((l) => l.expressions);
    expect(expressions).toHaveLength(80);
    expect(expressions.filter((e) => e.source === 'xml')).toHaveLength(73);
    expect(expressions.filter((e) => e.source === 'aggregation_formula')).toHaveLength(7);
    expect(expressions.filter((e) => e.xmlid === null)).toHaveLength(7);
    const xml = expressions.filter((e) => e.source === 'xml');
    expect(xml.filter((e) => e.engine === 'tax_tags')).toHaveLength(43);
    expect(xml.filter((e) => e.engine === 'aggregation')).toHaveLength(17);
    expect(xml.filter((e) => e.engine === 'external')).toHaveLength(13);
  });

  test('the 307 shortcut is materialized as the Odoo inverse does', () => {
    const line307 = line('l10n_gr_tr_307');
    expect(line307.aggregationFormula).not.toBeNull();
    expect(line307.expressions).toHaveLength(1);
    const [expression] = line307.expressions;
    expect(expression).toMatchObject({
      xmlid: null,
      source: 'aggregation_formula',
      label: 'balance',
      engine: 'aggregation',
      subformula: null,
      dateScope: 'strict_range',
    });
    expect(expression?.formula.startsWith('l10n_gr_301.balance +')).toBe(true);
    expect(expression?.references.lineCodes).toEqual([
      'l10n_gr_301',
      'l10n_gr_302',
      'l10n_gr_303',
      'l10n_gr_308',
      'l10n_gr_304',
      'l10n_gr_305',
      'l10n_gr_306',
      'l10n_gr_309',
    ]);
  });

  test('formula references follow the Odoo engines', () => {
    const line301 = line('l10n_gr_tr_301');
    expect(line301.expressions.map((e) => e.references.tags)).toEqual([[], ['301'], ['301rc']]);
    expect(line301.expressions[0]?.references.lineCodes).toEqual(['l10n_gr_301']);
    for (const l of GR_TAX_REPORT.lines) {
      for (const expression of l.expressions) {
        if (expression.engine === 'tax_tags') {
          expect(expression.references.tags).toHaveLength(1);
        } else {
          expect(expression.references.tags).toEqual([]);
        }
      }
    }
  });

  test('the report reads all 39 bundle tags plus 4 report-only tags', () => {
    const reportTags = grReportTagNames();
    expect(reportTags).toHaveLength(43);
    for (const tag of GR_TAG_NAMES) expect(reportTags).toContain(tag);
    expect(reportTags.filter((tag) => !GR_TAG_NAMES.includes(tag)).sort()).toEqual([
      '308rc',
      '309rc',
      '401',
      '483',
    ]);
  });

  test('every aggregation reference names a line of this report', () => {
    const codes = new Set(GR_TAX_REPORT.lines.flatMap((l) => (l.code === null ? [] : [l.code])));
    const referenced = grReportLineCodes();
    expect(referenced).toHaveLength(54);
    for (const code of referenced) expect(codes.has(code)).toBe(true);
  });

  test('carryover and date-scope fields are the two XML overrides', () => {
    const withCarryover = GR_TAX_REPORT.lines
      .flatMap((l) => l.expressions)
      .filter((e) => e.carryoverTarget !== null);
    expect(withCarryover.map((e) => e.carryoverTarget)).toEqual([
      'l10n_gr_401._applied_carryover_balance',
      'l10n_gr_483._applied_carryover_balance',
    ]);
    const nonDefaultScope = GR_TAX_REPORT.lines
      .flatMap((l) => l.expressions)
      .filter((e) => e.dateScope !== 'strict_range');
    expect(nonDefaultScope.map((e) => e.dateScope)).toEqual([
      'previous_return_period',
      'previous_return_period',
    ]);
    const line401 = line('l10n_gr_tr_401');
    expect(line401.expressions[0]).toMatchObject({
      engine: 'external',
      formula: 'most_recent',
      dateScope: 'previous_return_period',
    });
  });
});
