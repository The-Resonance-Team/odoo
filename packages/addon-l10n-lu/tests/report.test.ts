import { describe, expect, test } from 'bun:test';

import {
  LU_REPORT_COUNTS,
  LU_REPORT_LINE_CODES,
  LU_REPORT_PROVENANCE,
  LU_REPORT_TAG_NAMES,
  LU_TAX_REPORTS,
  type LuReportLine,
} from '@odoo/addon-l10n-lu';

const allLines: readonly LuReportLine[] = LU_TAX_REPORTS.flatMap((r) => r.lines);
const allExpressions = allLines.flatMap((l) => l.expressions);

describe('LU tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 4 reports, 3 columns, 162 lines, 134 expressions', () => {
    expect(LU_REPORT_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(LU_REPORT_COUNTS).toEqual({
      reports: 4,
      columns: 3,
      lines: 162,
      expressions: 134,
      taxTagsExpressions: 128,
      aggregationExpressions: 4,
      externalExpressions: 2,
      referencedTagNames: 128,
      referencedLineCodes: 13,
    });
    expect(LU_TAX_REPORTS.map((r) => r.xmlid)).toEqual([
      'l10n_lu.l10n_lu_tax_report_section_1',
      'l10n_lu.l10n_lu_tax_report_section_2',
      'l10n_lu.l10n_lu_tax_report_sections_3_4',
      'l10n_lu.tax_report',
    ]);
    expect(LU_TAX_REPORTS.map((r) => r.sequence)).toEqual([1, 2, 3, 10]);
  });

  test('the main report is a sectioned composite with a foreign-VAT switch', () => {
    const main = LU_TAX_REPORTS[3];
    expect(main?.xmlid).toBe('l10n_lu.tax_report');
    expect(main?.name).toEqual({
      en_US: 'Tax Report',
      fr: 'Rapport fiscal',
      de: 'Steuerbericht',
      lb: 'Steier Rapport',
    });
    expect(main?.rootReportRef).toBe('account.generic_tax_report');
    expect(main?.countryRef).toBe('base.lu');
    expect(main?.allowForeignVat).toBe(true);
    expect(main?.useSections).toBe(true);
    expect(main?.filterMultiCompany).toBe('tax_units');
    expect(main?.filterHierarchy).toBe('never');
    expect(main?.sectionReportXmlids).toEqual([
      'l10n_lu.l10n_lu_tax_report_section_1',
      'l10n_lu.l10n_lu_tax_report_section_2',
      'l10n_lu.l10n_lu_tax_report_sections_3_4',
    ]);
    expect(main?.columns).toHaveLength(0);
    expect(main?.lines).toHaveLength(0);
  });

  test('each section is a LU report with one balance column', () => {
    for (const section of LU_TAX_REPORTS.slice(0, 3)) {
      expect(section.countryRef).toBe('base.lu');
      expect(section.availabilityCondition).toBe('country');
      expect(section.allowForeignVat).toBe(false);
      expect(section.useSections).toBe(false);
      expect(section.columns).toHaveLength(1);
      expect(section.columns[0]?.expressionLabel).toBe('balance');
      expect(section.columns[0]?.figureType).toBe('monetary');
      expect(section.columns[0]?.sequence).toBe(10);
      expect(section.columns[0]?.name.en_US).toBe('Balance');
    }
  });

  test('lines are a flat depth-first list with effective hierarchy levels', () => {
    const section1 = LU_TAX_REPORTS[0];
    expect(section1?.lines.map((l) => l.sequence)).toEqual(
      Array.from({ length: 22 }, (_, i) => 20 + i * 10),
    );
    expect(section1?.lines[0]?.xmlid).toBe('l10n_lu.l10n_lu_tax_report_assessment_turnover');
    expect(section1?.lines[0]?.hierarchyLevel).toBe(0);
    expect(section1?.lines[1]?.hierarchyLevel).toBe(1);
    // _compute_hierarchy_level: a child of level 1 is level 3, then 5, then 7.
    expect(section1?.lines[2]?.hierarchyLevel).toBe(3);
    expect(section1?.lines[3]?.hierarchyLevel).toBe(5);
    const levelCounts = new Map<number, number>();
    for (const line of allLines) {
      levelCounts.set(line.hierarchyLevel, (levelCounts.get(line.hierarchyLevel) ?? 0) + 1);
    }
    expect([...levelCounts].sort((a, b) => a[0] - b[0])).toEqual([
      [0, 4],
      [1, 3],
      [3, 35],
      [5, 87],
      [7, 33],
    ]);
    // A parent always precedes its children in the flat list.
    const seen = new Set<string>();
    for (const line of allLines) {
      if (line.parentXmlid) expect(seen.has(line.parentXmlid)).toBe(true);
      seen.add(line.xmlid);
    }
  });

  test('foldability: children always unfolded, aggregation/external leaves never', () => {
    const never = allLines.filter((l) => l.foldability === 'never_unfolded');
    expect(never).toHaveLength(6);
    expect(
      never.every((l) => l.expressions.some((e) => ['aggregation', 'external'].includes(e.engine))),
    ).toBe(true);
    expect(allLines.filter((l) => l.foldability === 'always_unfolded')).toHaveLength(156);
    expect(
      allLines.every(
        (l) =>
          l.foldability !== 'never_unfolded' || !l.expressions.some((e) => e.engine === 'tax_tags'),
      ),
    ).toBe(true);
  });

  test('expression references: tags, aggregation line codes and defaults', () => {
    expect(LU_REPORT_TAG_NAMES).toHaveLength(128);
    expect(new Set(LU_REPORT_TAG_NAMES).size).toBe(128);
    expect([...LU_REPORT_TAG_NAMES].sort()).toEqual([...LU_REPORT_TAG_NAMES]);
    expect(LU_REPORT_LINE_CODES).toEqual([
      'LUTAX_021',
      'LUTAX_022',
      'LUTAX_037',
      'LUTAX_046',
      'LUTAX_056',
      'LUTAX_076',
      'LUTAX_227',
      'LUTAX_407',
      'LUTAX_410',
      'LUTAX_455',
      'LUTAX_456',
      'LUTAX_471',
      'LUTAX_768',
    ]);
    const defined = new Set(allLines.map((l) => l.code).filter((c): c is string => c !== null));
    for (const code of LU_REPORT_LINE_CODES) expect(defined.has(code)).toBe(true);
    // The XML sets no date_scope or carryover_target anywhere.
    expect(allExpressions.every((e) => e.dateScope === 'strict_range')).toBe(true);
    expect(allExpressions.every((e) => e.carryoverTarget === null)).toBe(true);
    // subformula is verbatim; only if_other_expr_* feeds lineCodes.
    expect(allExpressions.filter((e) => e.subformula === 'editable')).toHaveLength(2);
    expect(allExpressions.filter((e) => e.subformula?.startsWith('cross_report('))).toHaveLength(2);
    const taxTagExpressions = allExpressions.filter((e) => e.engine === 'tax_tags');
    expect(taxTagExpressions).toHaveLength(128);
    expect(taxTagExpressions.every((e) => e.references.tags.length === 1)).toBe(true);
    expect(taxTagExpressions.every((e) => !e.references.tags[0]?.startsWith('-'))).toBe(true);
    expect(allExpressions.every((e) => e.references.accountCodes.length === 0)).toBe(true);
  });
});
