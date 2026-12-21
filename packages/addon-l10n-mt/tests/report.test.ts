import { describe, expect, test } from 'bun:test';

import { MT_REPORT_COUNTS, MT_TAX_REPORT } from '@odoo/addon-l10n-mt';

function line(xmlid: string) {
  const row = MT_TAX_REPORT.lines.find((l) => l.xmlid === xmlid);
  if (!row) throw new Error(`missing report line ${xmlid}`);
  return row;
}

function expression(xmlid: string) {
  const row = MT_TAX_REPORT.lines.flatMap((l) => l.expressions).find((e) => e.xmlid === xmlid);
  if (!row) throw new Error(`missing report expression ${xmlid}`);
  return row;
}

describe('MT VAT report structure (account_tax_report_data.xml)', () => {
  test('report header: country MT, generic root and computed filters', () => {
    expect(MT_TAX_REPORT).toMatchObject({
      xmlid: 'tax_report',
      name: { en_US: 'Tax Report' },
      countryRef: 'base.mt',
      rootReportRef: 'account.generic_tax_report',
      sequence: 10,
      allowForeignVat: true,
      availabilityCondition: 'country',
      searchBar: false,
      loadMoreLimit: 500,
      defaultOpeningDateFilter: 'previous_return_period',
      filterDateRange: true,
      filterUnfoldAll: false,
      filterGrowthComparison: true,
      filterPeriodComparison: true,
      filterJournals: false,
      filterPartner: false,
      filterShowDraft: true,
      filterUnreconciled: false,
      filterMultiCompany: 'tax_units',
    });
  });

  test('columns: tax base and tax amount, monetary by default', () => {
    expect(MT_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_tax_base',
        sequence: 20,
        name: { en_US: 'Tax base' },
        expressionLabel: 'tax_base',
        figureType: 'monetary',
      },
      {
        xmlid: 'tax_report_tax_amount',
        sequence: 30,
        name: { en_US: 'Tax amount' },
        expressionLabel: 'tax_amount',
        figureType: 'monetary',
      },
    ]);
  });

  test('33 lines in document order with parent links', () => {
    // One shared auto_sequence counter over report, columns, lines and expressions.
    expect(line('tax_report_title_intra_com').sequence).toBe(40);
    expect(line('tax_report_line_I_1').sequence).toBe(50);
    expect(line('tax_report_line_I_2').sequence).toBe(70);
    const sequences = [
      MT_TAX_REPORT.sequence,
      ...MT_TAX_REPORT.columns.map((c) => c.sequence),
      ...MT_TAX_REPORT.lines.map((l) => l.sequence),
    ];
    for (const sequence of sequences) {
      expect(sequence).toBeGreaterThan(0);
      expect(sequence % 10).toBe(0);
    }
    expect(new Set(sequences).size).toBe(sequences.length);
    expect(line('tax_report_title_intra_com')).toMatchObject({ code: null, parentXmlid: null });
    expect(line('tax_report_line_I_1')).toMatchObject({
      code: 'mt_I_1',
      parentXmlid: 'tax_report_title_intra_com',
    });
    expect(line('tax_report_line_I_5_subtotal')).toMatchObject({ code: 'mt_I_subtotal' });
    expect(line('tax_report_title_adjustment_1')).toMatchObject({
      code: 'mt_adjustment_1',
      parentXmlid: null,
    });
  });

  test('hierarchy levels: explicit XML values, else parent + 3 or 1', () => {
    expect(line('tax_report_title_intra_com').hierarchyLevel).toBe(0);
    expect(line('tax_report_line_I_1').hierarchyLevel).toBe(3);
    expect(line('tax_report_line_I_5_subtotal').hierarchyLevel).toBe(3);
    expect(line('tax_report_title_adjustment_1').hierarchyLevel).toBe(1);
    expect(line('tax_report_title_excess_credit').hierarchyLevel).toBe(0);
    expect(line('tax_report_title_tax_payable').hierarchyLevel).toBe(0);
  });

  test('foldability from _compute_foldability', () => {
    expect(line('tax_report_title_intra_com').foldability).toBe('always_unfolded');
    expect(line('tax_report_line_I_1').foldability).toBe('always_unfolded');
    expect(line('tax_report_line_I_5_subtotal').foldability).toBe('never_unfolded');
    expect(line('tax_report_title_adjustment_1').foldability).toBe('never_unfolded');
    expect(line('tax_report_title_excess_credit_BF').foldability).toBe('never_unfolded');
  });

  test('tax_tags expressions keep the verbatim formula and its tag', () => {
    expect(expression('tax_report_line_I_1_tag_column1')).toEqual({
      xmlid: 'tax_report_line_I_1_tag_column1',
      label: 'tax_base',
      engine: 'tax_tags',
      formula: '-I.1_base',
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: { tags: ['I.1_base'], lineCodes: [], accountCodes: [] },
    });
    expect(expression('tax_report_line_III_1_tag_column2')).toMatchObject({
      label: 'tax_amount',
      formula: '-III.1_tax',
      references: { tags: ['III.1_tax'] },
    });
  });

  test('aggregation expressions record every line code, including labels and trailing spaces', () => {
    expect(expression('tax_report_line_excess_credit_tag_column1_subexp_1')).toMatchObject({
      label: 'BOX17',
      formula: 'mt_I_subtotal.tax_amount - mt_II_subtotal.tax_amount ',
      references: { lineCodes: ['mt_I_subtotal', 'mt_II_subtotal'] },
    });
    expect(expression('tax_report_line_excess_credit_tag_column1_subexp_2')).toMatchObject({
      label: 'BOX26',
      formula: 'mt_excess_credit.BOX17 + mt_III_subtotal.tax_amount ',
      references: { lineCodes: ['mt_excess_credit', 'mt_III_subtotal'] },
    });
    expect(expression('tax_report_line_excess_credit_tag_column1')).toMatchObject({
      label: 'tax_base',
      subformula: 'if_above(EUR(0))',
      references: {
        lineCodes: ['mt_IV_subtotal', 'mt_excess_credit', 'mt_adjustment_2', 'mt_adjustment_1'],
      },
    });
    expect(expression('tax_report_line_tax_payable_tag_column1_subexp_1')).toMatchObject({
      label: 'BOX43',
      references: {
        lineCodes: ['mt_excess_credit', 'mt_IV_subtotal', 'mt_adjustment_1', 'mt_adjustment_2'],
      },
    });
  });

  test('external expressions are editable literals with no references', () => {
    expect(expression('tax_report_line_adjustment_1_tag_column1')).toMatchObject({
      engine: 'external',
      formula: 'sum',
      subformula: 'editable',
      references: { tags: [], lineCodes: [], accountCodes: [] },
    });
  });

  test('every aggregation reference resolves to a line code', () => {
    const codes = new Set(MT_TAX_REPORT.lines.map((l) => l.code));
    for (const expr of MT_TAX_REPORT.lines.flatMap((l) => l.expressions)) {
      for (const code of expr.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
  });

  test('the XML reuses one expression xmlid on the I.5 subtotal', () => {
    const duplicated = MT_TAX_REPORT.lines
      .flatMap((l) => l.expressions)
      .filter((e) => e.xmlid === 'tax_report_line_I_5_tag_column1');
    expect(duplicated).toHaveLength(2);
    expect(duplicated.map((e) => e.label)).toEqual(['tax_base', 'tax_amount']);
  });

  test('pinned report counts', () => {
    expect(MT_REPORT_COUNTS).toEqual({
      columns: 2,
      lines: 33,
      expressions: 51,
      taxTagsExpressions: 35,
      aggregationExpressions: 13,
      externalExpressions: 3,
      tagReferences: 35,
      lineCodeReferences: 49,
    });
  });
});
