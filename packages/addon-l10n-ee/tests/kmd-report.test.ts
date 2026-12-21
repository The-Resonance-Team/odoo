import { describe, expect, test } from 'bun:test';

import {
  EE_KMD_MAIN_REPORT_XMLID,
  EE_KMD_REPORTS,
  EE_KMD_REPORT_COUNTS,
  EE_TAG_NAMES,
  eeKmdLine,
  eeKmdReport,
  eeKmdReportOnlyTaxTags,
  eeKmdTaxTagNames,
} from '@odoo/addon-l10n-ee';

const main = eeKmdReport(EE_KMD_MAIN_REPORT_XMLID);
if (!main) throw new Error('missing main KMD report');
const expressions = main.lines.flatMap((line) => line.expressions);

describe('KMD report structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 2 reports, 1 column, 31 lines, 54 expressions', () => {
    expect(EE_KMD_REPORTS).toHaveLength(2);
    expect(main.columns).toHaveLength(1);
    expect(main.lines).toHaveLength(31);
    expect(expressions).toHaveLength(54);
    expect(expressions.filter((e) => e.engine === 'tax_tags')).toHaveLength(39);
    expect(expressions.filter((e) => e.engine === 'aggregation')).toHaveLength(13);
    expect(expressions.filter((e) => e.engine === 'external')).toHaveLength(2);
    expect(EE_KMD_REPORT_COUNTS.expressions).toBe(54);
  });

  test('the line tree is complete; 27 lines have codes and 4 do not', () => {
    const xmlids = new Set(main.lines.map((line) => line.xmlid));
    for (const line of main.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(main.lines.filter((line) => line.parentXmlid === null)).toHaveLength(19);
    const coded = main.lines.filter((line) => line.code !== null);
    expect(coded).toHaveLength(27);
    expect(new Set(coded.map((line) => line.code)).size).toBe(27);
    expect(main.lines.filter((line) => line.code === null).map((line) => line.xmlid)).toEqual([
      'tax_report_line_5_3_cars',
      'tax_report_line_5_4_cars',
      'tax_report_line_12',
      'tax_report_line_13',
    ]);
  });

  test('no sequence is assigned: the EE root has no auto_sequence', () => {
    for (const report of EE_KMD_REPORTS) {
      expect(report.sequence).toBe(0);
      expect(report.columns.every((column) => column.sequence === 0)).toBe(true);
      expect(report.lines.every((line) => line.sequence === 0)).toBe(true);
    }
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(main.lines.filter((line) => line.foldability === 'always_unfolded')).toHaveLength(23);
    expect(main.lines.filter((line) => line.foldability === 'never_unfolded')).toHaveLength(8);
    expect(main.lines.filter((line) => line.foldability === 'foldable')).toHaveLength(0);
  });

  test('formulas are verbatim, including sign, spacing and rate constants', () => {
    expect(eeKmdLine('l10n_ee_vat_4')?.expressions[0]?.formula).toBe(
      'l10n_ee_vat_1_24.balance * 0.24 + l10n_ee_vat_1.balance * 0.22 + l10n_ee_vat_1_2.balance * 0.22 + l10n_ee_vat_1_1.balance * 0.2 + l10n_ee_vat_2.balance * 0.09 + l10n_ee_vat_2_1.balance * 0.05 + l10n_ee_vat_2_2.balance * 0.13',
    );
    expect(eeKmdLine('tax_report_line_13')?.expressions[0]?.formula).toBe(
      '-(l10n_ee_vat_4.balance + l10n_ee_vat_4_1.balance - l10n_ee_vat_5.balance + l10n_ee_vat_10.balance - l10n_ee_vat_11.balance)',
    );
    expect(eeKmdLine('l10n_ee_vat_1_1')?.expressions.find((e) => e.label === 'sale')?.formula).toBe(
      '-1_1_base',
    );
  });

  test('subformulas and figure types are kept', () => {
    expect(expressions.filter((e) => e.subformula === 'if_above(EUR(0))')).toHaveLength(2);
    expect(expressions.filter((e) => e.subformula === 'editable;rounding=0')).toHaveLength(2);
    expect(expressions.filter((e) => e.figureType === 'integer')).toHaveLength(2);
    expect(main.columns[0]?.figureType).toBe('monetary');
  });

  test('tax_tags references name one tag each; 39 distinct tags', () => {
    for (const expression of expressions.filter((e) => e.engine === 'tax_tags')) {
      expect(expression.references.tags).toHaveLength(1);
    }
    expect(eeKmdTaxTagNames()).toHaveLength(39);
    expect(new Set(eeKmdTaxTagNames()).size).toBe(39);
  });

  test('report-only tags are the manual and superseded lines; no bundle tag is unused', () => {
    expect(eeKmdReportOnlyTaxTags()).toEqual(['1_2_base', '1_2_tax', '7', '10', '11']);
    const reportTags = new Set(eeKmdTaxTagNames());
    expect(EE_TAG_NAMES.filter((tag) => !reportTags.has(tag))).toEqual([]);
  });

  test('aggregation references resolve to report line codes', () => {
    const codes = new Set(main.lines.flatMap((line) => (line.code ? [line.code] : [])));
    for (const expression of expressions.filter((e) => e.engine === 'aggregation')) {
      for (const code of expression.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
  });

  test('the KMD INF report is a section report wrapping the main one', () => {
    const inf = eeKmdReport('kmd_inf_tax_report');
    expect(inf?.name).toEqual({ en_US: 'KMD Report', et_EE: 'KMD aruanne' });
    expect(inf?.countryRef).toBe('base.ee');
    expect(inf?.rootReportRef).toBe('account.generic_tax_report');
    expect(inf?.allowForeignVat).toBe(true);
    expect(inf?.useSections).toBe(true);
    expect(inf?.sectionReportRefs).toEqual(['l10n_ee.tax_report']);
    expect(inf?.lines).toEqual([]);
  });
});
