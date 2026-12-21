import { describe, expect, test } from 'bun:test';

import { LA_TAG_NAMES, LA_TAX_REPORT, type LaReportLine } from '@odoo/addon-l10n-la';

const line = (xmlid: string): LaReportLine => {
  const found = LA_TAX_REPORT.lines.find((l) => l.xmlid === xmlid);
  if (!found) throw new Error(`missing ${xmlid}`);
  return found;
};

const expression = (lineXmlid: string, label: string) => {
  const found = line(lineXmlid).expressions.find((e) => e.label === label);
  if (!found) throw new Error(`missing ${lineXmlid}.${label}`);
  return found;
};

describe('LA VAT return structure (account_tax_report_data.xml)', () => {
  test('pins the report header', () => {
    expect(LA_TAX_REPORT).toMatchObject({
      xmlid: 'l10n_la_tax_report',
      name: {
        en_US: 'VAT Return (01/ອມພ)',
        lo_LA: 'ໃບແຈ້ງ-ມອບອາກອນມູນຄ່າເພີ່ມ (ແບບພິມ 01/ອມພ)',
      },
      countryRef: 'base.la',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      onlyTaxExigible: true,
      defaultOpeningDateFilter: 'previous_return_period',
      filterMultiCompany: 'tax_units',
    });
  });

  test('four columns in document order, sequences 20-50', () => {
    expect(LA_TAX_REPORT.columns.map((c) => c.expressionLabel)).toEqual([
      'cell_base',
      'base',
      'cell_tax',
      'tax',
    ]);
    expect(LA_TAX_REPORT.columns.map((c) => c.sequence)).toEqual([20, 30, 40, 50]);
    expect(LA_TAX_REPORT.columns.map((c) => c.figureType)).toEqual([
      'string',
      null,
      'string',
      null,
    ]);
    expect(LA_TAX_REPORT.columns[1]?.name).toEqual({
      en_US: 'Base',
      lo_LA: 'ພື້ນຖານຄິດໄລ່',
    });
  });

  test('26 lines: 4 sections plus 22 form lines, sequences 60-310', () => {
    expect(LA_TAX_REPORT.lines).toHaveLength(26);
    expect(LA_TAX_REPORT.lines.map((l) => l.sequence)).toEqual(
      Array.from({ length: 26 }, (_, i) => 60 + i * 10),
    );
    const sections = LA_TAX_REPORT.lines.filter((l) => l.code === null);
    expect(sections.map((l) => l.xmlid)).toEqual([
      'l10n_la_tax_report_section_a',
      'l10n_la_tax_report_section_b',
      'l10n_la_tax_report_section_c',
      'l10n_la_tax_report_section_d',
    ]);
    expect(sections.every((l) => l.hierarchyLevel === 0 && l.parentXmlid === null)).toBe(true);
    const codes = LA_TAX_REPORT.lines.flatMap((l) => (l.code === null ? [] : [l.code]));
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('every parent and aggregation line code resolves', () => {
    const xmlids = new Set(LA_TAX_REPORT.lines.map((l) => l.xmlid));
    const codes = new Set(LA_TAX_REPORT.lines.flatMap((l) => (l.code === null ? [] : [l.code])));
    for (const row of LA_TAX_REPORT.lines) {
      if (row.parentXmlid !== null) expect(xmlids.has(row.parentXmlid)).toBe(true);
      for (const expr of row.expressions) {
        for (const code of expr.references.lineCodes) expect(codes.has(code)).toBe(true);
      }
    }
  });

  test('49 expressions with unique xmlids', () => {
    const all = LA_TAX_REPORT.lines.flatMap((l) => l.expressions);
    expect(all).toHaveLength(49);
    expect(new Set(all.map((e) => e.xmlid)).size).toBe(49);
    expect(new Set(all.map((e) => e.engine))).toEqual(
      new Set(['text', 'tax_tags', 'aggregation', 'external']),
    );
  });

  test('pins the refundable-VAT formula and its terms', () => {
    const tax = expression('l10n_la_tax_report_la_13', 'tax');
    expect(tax.formula).toBe('LA_13.excess * LA_03.base / (LA_05.base - LA_01.base)');
    expect(tax.subformula).toBe('ignore_zero_division');
    expect(tax.references.lineCodes).toEqual(['LA_13', 'LA_03', 'LA_05', 'LA_01']);
    expect(expression('l10n_la_tax_report_la_13', 'excess').subformula).toBe('if_above(LAK(0))');
  });

  test('pins the carryover and the previous-period external expression', () => {
    expect(expression('l10n_la_tax_report_la_18', '_carryover_tax')).toMatchObject({
      engine: 'aggregation',
      formula: 'LA_18.tax',
      carryoverTarget: 'LA_14A._applied_carryover_tax',
    });
    expect(expression('l10n_la_tax_report_la_14a', '_applied_carryover_tax')).toMatchObject({
      engine: 'external',
      formula: 'most_recent',
      dateScope: 'previous_return_period',
    });
  });

  test('foldability follows _compute_foldability', () => {
    expect(line('l10n_la_tax_report_section_a').foldability).toBe('always_unfolded');
    expect(line('l10n_la_tax_report_la_01').foldability).toBe('always_unfolded');
    expect(line('l10n_la_tax_report_la_05').foldability).toBe('never_unfolded');
    // Children win over the aggregation expressions.
    expect(line('l10n_la_tax_report_la_14').foldability).toBe('always_unfolded');
    expect(line('l10n_la_tax_report_la_14a').foldability).toBe('never_unfolded');
  });

  test('tax tag references split into bundle tags and report-only tags', () => {
    const referenced = new Set(
      LA_TAX_REPORT.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)),
    );
    expect(referenced.size).toBe(15);
    const known = new Set(LA_TAG_NAMES);
    const reportOnly = [...referenced].filter((name) => !known.has(name));
    expect(reportOnly.sort()).toEqual(
      [
        'ດັດແກ້ ຂໍຄືນໄດ້ຕື່ມ',
        'ດັດແກ້ ມອບຕື່ມ',
        'ດັດແກ້ ຫັກໄດ້ຕື່ມ',
        'ປັບໃໝ ແຈ້ງຊັກຊ້າ',
        'ອມພ ຂໍຄືນ',
        'ອມພ ຫັກບໍ່ໝົດ 3 ເດືອນ',
      ].sort(),
    );
    // A leading '-' negates the tag; the reference keeps only the name.
    expect(expression('l10n_la_tax_report_la_01', 'base').formula).toBe('-ຂາຍ ຍົກເວັ້ນ');
    expect(expression('l10n_la_tax_report_la_01', 'base').references.tags).toEqual(['ຂາຍ ຍົກເວັ້ນ']);
  });
});
