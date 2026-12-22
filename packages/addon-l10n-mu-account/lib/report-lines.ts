import type { MuReportExpressionSource, MuReportLineSource } from './report-types';

// The 37 account.report.line records of l10n_mu_account
// data/tax_report-mu.xml, in document (depth-first) order. Every value is
// verbatim from the XML; only the three top-level lines set hierarchy_level
// (0), so the others take the computed level.
//
// Expressions are listed in document order too. Their sequence stays 0
// because the XML root <odoo> has no auto_sequence attribute
// (odoo/tools/convert.py:628, 661-665); subformula text and date scopes are
// kept verbatim.

const expr = (
  xmlid: string,
  label: string,
  engine: string,
  formula: string,
  options: {
    readonly subformula?: string;
    readonly dateScope?: string;
    readonly carryoverTarget?: string;
    readonly figureType?: string;
  } = {},
): MuReportExpressionSource => ({ xmlid, label, engine, formula, ...options });

const line = (
  xmlid: string,
  code: string | null,
  name: string,
  parentXmlid: string | null,
  expressions: readonly MuReportExpressionSource[],
  hierarchyLevel?: number,
): MuReportLineSource => ({
  xmlid,
  code,
  name,
  parentXmlid,
  expressions,
  ...(hierarchyLevel === undefined ? {} : { hierarchyLevel }),
});

export const MU_REPORT_LINE_SOURCES: readonly MuReportLineSource[] = [
  line('mu_tr_output', null, 'OUTPUT', null, [], 0),
  line('mu_tr_T1', null, '1. Taxable supplies', 'mu_tr_output', []),
  line('mu_tr_T1_1', 'T1_1', '1.1. Zero-rated supplies (Exports)', 'mu_tr_T1', [
    expr('mu_tr_T1_1_value', 'value', 'tax_tags', '-T1_1_value'),
  ]),
  line('mu_tr_T1_2', 'T1_2', '1.2. Zero-rated supplies other than exports', 'mu_tr_T1', [
    expr('mu_tr_T1_2_value', 'value', 'tax_tags', '-T1_2_value'),
  ]),
  line('mu_tr_T1_3', 'T1_3', '1.3. Taxable supplies made to exempt bodies or persons', 'mu_tr_T1', [
    expr('mu_tr_T1_3_value', 'value', 'tax_tags', 'T1_3_value'),
  ]),
  line('mu_tr_T1_4', 'T1_4', '1.4. Other taxable supplies', 'mu_tr_T1', [
    expr('mu_tr_T1_4_value', 'value', 'tax_tags', '-T1_4_value'),
    expr('mu_tr_T1_4_vat', 'vat', 'tax_tags', '-T1_4_vat'),
  ]),
  line('mu_tr_T2', 'T2', '2. Deferred VAT on importations', 'mu_tr_output', [
    expr('mu_tr_T2_vat', 'vat', 'tax_tags', 'T2_vat'),
  ]),
  line('mu_tr_T3', 'T3', '3. Exempt supplies', 'mu_tr_output', [
    expr('mu_tr_T3_value', 'value', 'tax_tags', '-T3_value'),
  ]),
  line('mu_tr_T4', 'T4', '4. Penalty on excess amount overclaimed', 'mu_tr_output', [
    expr('mu_tr_T4_vat', 'vat', 'external', 'sum', { subformula: 'editable;rounding=2' }),
  ]),
  line('mu_tr_T5', 'T5', '5. Total', 'mu_tr_output', [
    expr(
      'mu_tr_T5_value',
      'value',
      'aggregation',
      'T1_1.value + T1_2.value + T1_3.value + T1_4.value + T3.value',
    ),
    expr('mu_tr_T5_vat', 'vat', 'aggregation', 'T1_4.vat + T2.vat + T4.vat'),
  ]),
  line('mu_tr_input', null, 'INPUT - Imports and Purchases', null, [], 0),
  line(
    'mu_tr_T6',
    null,
    '6. Taxable input on which input tax is allowed as credit',
    'mu_tr_input',
    [],
  ),
  line('mu_tr_T6_1', 'T6_1', '6.1. Capital goods imported', 'mu_tr_T6', [
    expr('mu_tr_T6_1_value', 'value', 'tax_tags', 'T6_1_value'),
    expr('mu_tr_T6_1_vat', 'vat', 'tax_tags', 'T6_1_vat'),
  ]),
  line('mu_tr_T6_2', 'T6_2', '6.2. Zero-rated imports', 'mu_tr_T6', [
    expr('mu_tr_T6_2_value', 'value', 'tax_tags', 'T6_2_value'),
  ]),
  line('mu_tr_T6_3', 'T6_3', '6.3. Other imports', 'mu_tr_T6', [
    expr('mu_tr_T6_3_value', 'value', 'tax_tags', 'T6_3_value'),
    expr('mu_tr_T6_3_vat', 'vat', 'tax_tags', 'T6_3_vat'),
  ]),
  line('mu_tr_T6_4', 'T6_4', '6.4. Capital goods purchased locally', 'mu_tr_T6', [
    expr('mu_tr_T6_4_value', 'value', 'tax_tags', 'T6_4_value'),
    expr('mu_tr_T6_4_vat', 'vat', 'tax_tags', 'T6_4_vat'),
  ]),
  line('mu_tr_T6_5', 'T6_5', '6.5. Zero-rated goods and services purchased locally', 'mu_tr_T6', [
    expr('mu_tr_T6_5_value', 'value', 'tax_tags', 'T6_5_value'),
  ]),
  line('mu_tr_T6_6', 'T6_6', '6.6. Other goods and services purchased locally', 'mu_tr_T6', [
    expr('mu_tr_T6_6_value', 'value', 'tax_tags', 'T6_6_value'),
    expr('mu_tr_T6_6_vat', 'vat', 'tax_tags', 'T6_6_vat'),
  ]),
  line(
    'mu_tr_T7',
    'T7',
    '7. Taxable input on which no input tax is allowed as credit',
    'mu_tr_input',
    [expr('mu_tr_T7_value', 'value', 'external', 'sum', { subformula: 'editable;rounding=2' })],
  ),
  line('mu_tr_T8', null, '8. Exempt input', 'mu_tr_input', []),
  line('mu_tr_T8_1', 'T8_1', '8.1. Imported goods', 'mu_tr_T8', [
    expr('mu_tr_T8_1_value', 'value', 'tax_tags', 'T8_1_value'),
  ]),
  line('mu_tr_T8_2', 'T8_2', '8.2. Goods and services purchased locally', 'mu_tr_T8', [
    expr('mu_tr_T8_2_value', 'value', 'tax_tags', 'T8_2_value'),
  ]),
  line('mu_tr_T9', 'T9', '9. Total', 'mu_tr_input', [
    expr(
      'mu_tr_T9_value',
      'value',
      'aggregation',
      'T6_1.value + T6_2.value + T6_3.value + T6_4.value + T6_5.value + T6_6.value + T7.value + T8_1.value + T8_2.value',
    ),
    expr('mu_tr_T9_vat', 'vat', 'aggregation', 'T6_1.vat + T6_3.vat + T6_4.vat + T6_6.vat'),
  ]),
  line('mu_tr_T10', 'T10', '10. Input tax deductible', 'mu_tr_input', [
    expr('mu_tr_T10_vat', 'vat', 'aggregation', 'T6_1.vat + T6_6.vat'),
  ]),
  line('mu_tr_vat_account', null, 'VAT ACCOUNT', null, [], 0),
  line(
    'mu_tr_T11',
    'T11',
    '11. VAT due and payable / (Excess VAT) (5B minus 10B)',
    'mu_tr_vat_account',
    [expr('mu_tr_T11_vat', 'vat', 'aggregation', 'T5.vat - T10.vat')],
  ),
  line('mu_tr_T12', 'T12', '12. Excess amount of VAT brought forward', 'mu_tr_vat_account', [
    expr('mu_tr_T12_applied_carryover', '_applied_carryover_balance', 'external', 'most_recent', {
      dateScope: 'previous_return_period',
    }),
    expr('mu_tr_T12_tag', 'tag', 'tax_tags', 'T12_tag'),
    expr('mu_tr_T12_vat', 'vat', 'aggregation', 'T12.tag + T12._applied_carryover_balance'),
  ]),
  line('mu_tr_T13', 'T13', '13. VAT adjustment: Increase /(Decrease)', 'mu_tr_vat_account', [
    expr('mu_tr_T13_vat', 'vat', 'external', 'sum', { subformula: 'editable;rounding=2' }),
  ]),
  line('mu_tr_T14', 'T14', '14. VAT due and payable / (Excess VAT)', 'mu_tr_vat_account', [
    expr('mu_tr_T14_vat', 'vat', 'aggregation', 'T11.vat - T12.vat + T13.vat'),
  ]),
  line(
    'mu_tr_T15',
    'T15',
    '15. Claim for repayment of VAT - Proportion claimable',
    'mu_tr_vat_account',
    [
      expr(
        'mu_tr_T15_safe_div',
        '_safe_div',
        'aggregation',
        '(T1_1.value + T1_2.value) / (T5.value - T3.value) * 100',
        {
          subformula: 'ignore_zero_division',
        },
      ),
      expr('mu_tr_T15_rounded', '_rounded', 'aggregation', 'T15._safe_div', {
        subformula: 'round(0)',
      }),
      expr('mu_tr_T15_percent', 'percent', 'aggregation', 'T15._rounded', {
        subformula: 'if_other_expr_below(T14.vat, MUR(0))',
        figureType: 'percentage',
      }),
    ],
  ),
  line('mu_tr_T15_1', 'T15_1', '15.1. On capital goods', 'mu_tr_T15', [
    expr('mu_tr_T15_1_value', 'value', 'external', 'sum', { subformula: 'editable;rounding=2' }),
  ]),
  line('mu_tr_T15_2', 'T15_2', '15.2. In respect of other goods and services', 'mu_tr_T15', [
    expr('mu_tr_T15_2_value', 'value', 'external', 'sum', { subformula: 'editable;rounding=2' }),
  ]),
  line('mu_tr_T15_3', 'T15_3', '15.3. Total repayment claimed', 'mu_tr_T15', [
    expr(
      'mu_tr_T15_3_vat_safe_div',
      '_safe_div',
      'aggregation',
      '(T15.percent / 100) * (T15_1.value + T15_2.value)',
      {
        subformula: 'ignore_zero_division',
      },
    ),
    expr('mu_tr_T15_3_vat', 'vat', 'aggregation', 'T15_3._safe_div', {
      subformula: 'if_other_expr_below(T14.vat, MUR(0))',
    }),
  ]),
  line('mu_tr_T16', 'T16', '16. Excess VAT carried forward', 'mu_tr_vat_account', [
    expr('mu_tr_T16_vat', 'vat', 'aggregation', 'T14.vat + T15_3.vat'),
    expr('mu_tr_T16_vat_carryover', '_carryover_balance', 'aggregation', 'T16.vat', {
      carryoverTarget: 'T12._applied_carryover_balance',
    }),
  ]),
  line('mu_tr_T17', 'T17', '17. Penalty for submission after due date', 'mu_tr_vat_account', [
    expr('mu_tr_T17_vat', 'vat', 'external', 'sum', { subformula: 'editable;rounding=2' }),
  ]),
  line(
    'mu_tr_T18',
    'T18',
    '18. Penalty and interest for payment of VAT after due date',
    'mu_tr_vat_account',
    [expr('mu_tr_T18_vat', 'vat', 'external', 'sum', { subformula: 'editable;rounding=2' })],
  ),
  line(
    'mu_tr_T19',
    'T19',
    '19. Total VAT / Penalties / Interests due and payable',
    'mu_tr_vat_account',
    [expr('mu_tr_T19_vat', 'vat', 'aggregation', 'T16.vat + T17.vat + T18.vat')],
  ),
];
