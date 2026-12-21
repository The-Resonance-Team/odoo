import { describe, expect, test } from 'bun:test';

import { MK_TAG_NAMES, MK_TAX_REPORT } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_mk/data/tax_report.xml, with sequences
// and computed values from odoo-old/addons/account/models/account_report.py
// (:468-475 hierarchy, :488-502 foldability, :969-995 aggregation terms).

const expressions = MK_TAX_REPORT.lines.flatMap((line) => line.expressions);
const lineCodes = new Set(MK_TAX_REPORT.lines.map((line) => line.code).filter(Boolean));

describe('MK VAT-04 report structure', () => {
  test('pins the XML record counts', () => {
    expect(MK_TAX_REPORT.xmlid).toBe('l10n_mk_vat_04');
    expect(MK_TAX_REPORT.columns.length).toBe(2);
    expect(MK_TAX_REPORT.lines.length).toBe(22);
    expect(expressions.length).toBe(32);
    expect(expressions.filter((e) => e.engine === 'tax_tags').length).toBe(27);
    expect(expressions.filter((e) => e.engine === 'aggregation').length).toBe(1);
    expect(expressions.filter((e) => e.engine === 'external').length).toBe(4);
  });

  test('keeps the report header values', () => {
    expect(MK_TAX_REPORT.name).toEqual({
      en_US: 'Tax Return - VAT-04',
      ru: 'ДАНОЧНА ПРИЈАВА - ДДВ-04',
    });
    expect(MK_TAX_REPORT.countryRef).toBe('base.mk');
    expect(MK_TAX_REPORT.rootReportRef).toBe('account.generic_tax_report');
    expect(MK_TAX_REPORT.allowForeignVat).toBe(true);
    expect(MK_TAX_REPORT.availabilityCondition).toBe('country');
    expect(MK_TAX_REPORT.sequence).toBe(10);
  });

  test('the two columns are the base and tax labels', () => {
    expect(MK_TAX_REPORT.columns.map((c) => [c.sequence, c.expressionLabel, c.name.en_US])).toEqual(
      [
        [20, 'base', 'Tax base excluding VAT'],
        [30, 'tax', 'VAT'],
      ],
    );
  });

  test('lines are sequenced depth-first and nested one level under the sections', () => {
    expect(MK_TAX_REPORT.lines[0]?.sequence).toBe(40);
    expect(MK_TAX_REPORT.lines[21]?.sequence).toBe(250);
    expect(MK_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      MK_TAX_REPORT.lines.map((_, index) => 40 + index * 10),
    );
    const top = MK_TAX_REPORT.lines.filter((line) => line.parentXmlid === null);
    expect(top.map((line) => line.xmlid)).toEqual(['l10n_mk_vat_1', 'l10n_mk_vat_2']);
    for (const line of top) expect(line.hierarchyLevel).toBe(0);
    for (const line of MK_TAX_REPORT.lines.filter((candidate) => candidate.parentXmlid !== null)) {
      expect(line.hierarchyLevel).toBe(3);
      expect(MK_TAX_REPORT.lines.some((parent) => parent.xmlid === line.parentXmlid)).toBe(true);
    }
  });

  test('foldability follows children and external/aggregation engines', () => {
    for (const line of MK_TAX_REPORT.lines) {
      const hasChildren = MK_TAX_REPORT.lines.some((other) => other.parentXmlid === line.xmlid);
      const engines = line.expressions.map((e) => e.engine);
      if (hasChildren) expect(line.foldability).toBe('always_unfolded');
      else if (engines.some((engine) => engine === 'aggregation' || engine === 'external')) {
        expect(line.foldability).toBe('never_unfolded');
      } else expect(line.foldability).toBe('always_unfolded');
    }
  });

  test('the aggregation formula reads existing line codes', () => {
    const aggregation = expressions.find((e) => e.engine === 'aggregation');
    expect(aggregation?.references.lineCodes).toEqual([
      'l10n_mk_01_02',
      'l10n_mk_03_04',
      'l10n_mk_05_06',
      'l10n_mk_12_13',
      'l10n_mk_14_15',
      'l10n_mk_16_17',
      'l10n_mk_18_19',
    ]);
    for (const code of aggregation?.references.lineCodes ?? []) {
      expect(lineCodes.has(code)).toBe(true);
    }
  });

  test('tax_tags formulas read 27 distinct numeric tags', () => {
    const tags = expressions
      .filter((e) => e.engine === 'tax_tags')
      .flatMap((e) => e.references.tags);
    expect(tags.length).toBe(27);
    expect(new Set(tags).size).toBe(27);
    for (const tag of tags) expect(tag).toMatch(/^[0-9]+$/);
    const taxTags = new Set(MK_TAG_NAMES);
    const withoutTax = tags.filter((tag) => !taxTags.has(tag)).sort();
    // The report has lines for tags that no MK tax posts to.
    expect(withoutTax).toEqual(['08', '09', '10', '11', '14', '15', '18', '19']);
  });

  test('external formulas are opaque and keep their subformula', () => {
    const external = expressions.filter((e) => e.engine === 'external');
    expect(external.map((e) => e.formula)).toEqual([
      'l10n_mk_21_22.tax + l10n_mk_23_24.tax + l10n_mk_25_26.tax + l10n_mk_27_28.tax',
      'most_recent',
      'l10n_mk_20.tax - l10n_mk_29.tax + l10n_mk_30.tax',
      'most_recent',
    ]);
    expect(external.map((e) => e.subformula)).toEqual([
      null,
      'editable;rounding=2',
      null,
      'editable;rounding=2',
    ]);
    for (const expression of external) {
      expect(expression.references).toEqual({ tags: [], lineCodes: [], accountCodes: [] });
    }
  });

  test('non-empty line codes are unique', () => {
    const codes = MK_TAX_REPORT.lines.map((line) => line.code).filter(Boolean);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
