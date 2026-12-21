import { describe, expect, test } from 'bun:test';

import { MU_REPORT_COUNTS, MU_TAX_REPORT } from '@odoo/addon-l10n-mu';

function line(xmlid: string) {
  const row = MU_TAX_REPORT.lines.find((l) => l.xmlid === xmlid);
  if (!row) throw new Error(`missing report line ${xmlid}`);
  return row;
}

function expression(xmlid: string) {
  const row = MU_TAX_REPORT.lines.flatMap((l) => l.expressions).find((e) => e.xmlid === xmlid);
  if (!row) throw new Error(`missing report expression ${xmlid}`);
  return row;
}

describe('MU VAT3 report structure (tax_report-mu.xml)', () => {
  test('report header: country MU, generic root and computed filters', () => {
    expect(MU_TAX_REPORT).toMatchObject({
      xmlid: 'mu_tax_report',
      name: { en_US: 'VAT3 Report' },
      countryRef: 'base.mu',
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

  test('columns: percent, value and VAT', () => {
    expect(MU_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'mu_tr_col_percent',
        sequence: 20,
        name: { en_US: 'Percent' },
        expressionLabel: 'percent',
        figureType: 'percentage',
      },
      {
        xmlid: 'mu_tr_col_value',
        sequence: 30,
        name: { en_US: 'Value' },
        expressionLabel: 'value',
        figureType: 'monetary',
      },
      {
        xmlid: 'mu_tr_col_vat',
        sequence: 40,
        name: { en_US: 'VAT' },
        expressionLabel: 'vat',
        figureType: 'monetary',
      },
    ]);
  });

  test('37 lines in document order with parent links', () => {
    expect(MU_TAX_REPORT.lines).toHaveLength(37);
    expect(line('mu_tr_output')).toMatchObject({
      code: null,
      parentXmlid: null,
      sequence: 50,
    });
    expect(line('mu_tr_T1')).toMatchObject({
      code: null,
      parentXmlid: 'mu_tr_output',
      sequence: 60,
    });
    expect(line('mu_tr_T1_1')).toMatchObject({ code: 'T1_1', sequence: 70 });
    expect(line('mu_tr_T6')).toMatchObject({ code: null, parentXmlid: 'mu_tr_input' });
    expect(line('mu_tr_vat_account')).toMatchObject({ code: null, parentXmlid: null });
    expect(line('mu_tr_T19')).toMatchObject({ code: 'T19', parentXmlid: 'mu_tr_vat_account' });
    const sequences = [
      MU_TAX_REPORT.sequence,
      ...MU_TAX_REPORT.columns.map((c) => c.sequence),
      ...MU_TAX_REPORT.lines.map((l) => l.sequence),
    ];
    for (const sequence of sequences) {
      expect(sequence).toBeGreaterThan(0);
      expect(sequence % 10).toBe(0);
    }
    expect(new Set(sequences).size).toBe(sequences.length);
  });

  test('hierarchy levels: explicit XML values, else parent + 3', () => {
    expect(line('mu_tr_output').hierarchyLevel).toBe(0);
    expect(line('mu_tr_T1').hierarchyLevel).toBe(3);
    expect(line('mu_tr_T1_1').hierarchyLevel).toBe(5);
    expect(line('mu_tr_input').hierarchyLevel).toBe(0);
    expect(line('mu_tr_T6_6').hierarchyLevel).toBe(5);
    expect(line('mu_tr_vat_account').hierarchyLevel).toBe(0);
    expect(line('mu_tr_T15_3').hierarchyLevel).toBe(5);
  });

  test('foldability from _compute_foldability', () => {
    expect(line('mu_tr_output').foldability).toBe('always_unfolded');
    expect(line('mu_tr_T1').foldability).toBe('always_unfolded');
    expect(line('mu_tr_T1_1').foldability).toBe('always_unfolded');
    expect(line('mu_tr_T4').foldability).toBe('never_unfolded');
    expect(line('mu_tr_T5').foldability).toBe('never_unfolded');
    expect(line('mu_tr_T15').foldability).toBe('always_unfolded');
    expect(line('mu_tr_T15_1').foldability).toBe('never_unfolded');
    expect(MU_TAX_REPORT.lines.filter((l) => l.foldability === 'never_unfolded')).toHaveLength(16);
  });

  test('tax_tags expressions keep the verbatim formula and its tag', () => {
    expect(expression('mu_tr_T1_4_value')).toEqual({
      xmlid: 'mu_tr_T1_4_value',
      label: 'value',
      engine: 'tax_tags',
      formula: '-T1_4_value',
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: { tags: ['T1_4_value'], lineCodes: [], accountCodes: [] },
    });
    expect(expression('mu_tr_T6_1_vat')).toMatchObject({
      engine: 'tax_tags',
      formula: 'T6_1_vat',
      references: { tags: ['T6_1_vat'] },
    });
  });

  test('aggregation expressions record every line code', () => {
    expect(expression('mu_tr_T5_value')).toMatchObject({
      formula: 'T1_1.value + T1_2.value + T1_3.value + T1_4.value + T3.value',
      references: { lineCodes: ['T1_1', 'T1_2', 'T1_3', 'T1_4', 'T3'] },
    });
    expect(expression('mu_tr_T5_vat')).toMatchObject({
      formula: 'T1_4.vat + T2.vat + T4.vat',
      references: { lineCodes: ['T1_4', 'T2', 'T4'] },
    });
    expect(expression('mu_tr_T15_percent')).toMatchObject({
      formula: 'T15._rounded',
      subformula: 'if_other_expr_below(T14.vat, MUR(0))',
      references: { lineCodes: ['T15'] },
    });
    expect(expression('mu_tr_T9_value').references.lineCodes).toEqual([
      'T6_1',
      'T6_2',
      'T6_3',
      'T6_4',
      'T6_5',
      'T6_6',
      'T7',
      'T8_1',
      'T8_2',
    ]);
  });

  test('subformulas, date scopes and carryover targets are kept', () => {
    expect(expression('mu_tr_T12_applied_carryover')).toMatchObject({
      engine: 'external',
      formula: 'most_recent',
      dateScope: 'previous_return_period',
    });
    expect(
      MU_TAX_REPORT.lines
        .flatMap((l) => l.expressions)
        .filter((e) => e.dateScope !== 'strict_range'),
    ).toHaveLength(1);
    expect(expression('mu_tr_T16_vat_carryover')).toMatchObject({
      carryoverTarget: 'T12._applied_carryover_balance',
      subformula: null,
    });
    // eval="False" is the boolean false, recorded as unset; text subformulas stay verbatim.
    expect(expression('mu_tr_T4_vat')).toMatchObject({
      engine: 'external',
      formula: 'sum',
      subformula: 'editable;rounding=2',
    });
    expect(
      MU_TAX_REPORT.lines
        .flatMap((l) => l.expressions)
        .filter((e) => e.subformula === 'editable;rounding=2'),
    ).toHaveLength(7);
  });

  test('every aggregation reference resolves to a line code', () => {
    const codes = new Set(MU_TAX_REPORT.lines.map((l) => l.code));
    for (const expr of MU_TAX_REPORT.lines.flatMap((l) => l.expressions)) {
      for (const code of expr.references.lineCodes) expect(codes.has(code)).toBe(true);
    }
    expect(
      MU_TAX_REPORT.lines.flatMap((l) => l.expressions).filter((e) => e.engine === 'account_codes'),
    ).toHaveLength(0);
  });

  test('pinned report counts', () => {
    expect(MU_REPORT_COUNTS).toEqual({
      columns: 3,
      lines: 37,
      expressions: 44,
      taxTagsExpressions: 20,
      aggregationExpressions: 16,
      externalExpressions: 8,
      tagReferences: 20,
      lineCodeReferences: 45,
    });
  });
});
