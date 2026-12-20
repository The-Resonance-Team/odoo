// Thailand P.P. 30 VAT report structure.
//
// Source: odoo-old/addons/l10n_th/data/account_tax_report_data.xml (Odoo 20
// @ 67611077d3ee). This is the XML structure as typed data: the report, its
// column, its 16 lines and 18 expressions, with every formula verbatim.
// The report engine that evaluates them is not ported (see docs/diff).
import type { ThTranslatedText } from './bundle';

export type ThReportEngine = 'tax_tags' | 'aggregation' | 'external';

export interface ThReportExpression {
  readonly label: string;
  readonly engine: ThReportEngine;
  /** Verbatim formula: a tax tag name, a report line reference, or 'most_recent'. */
  readonly formula: string;
  readonly subformula?: string;
  readonly dateScope?: string;
  /** The expression this one carries over into. */
  readonly carryoverTarget?: string;
}

export interface ThReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: ThTranslatedText;
  readonly parentXmlid: string | null;
  /** account.report.line.aggregation_formula, when the line has no expression. */
  readonly aggregationFormula?: string;
  readonly expressions: readonly ThReportExpression[];
}

export interface ThReportColumn {
  readonly name: ThTranslatedText;
  readonly expressionLabel: string;
}

export interface ThTaxReport {
  readonly xmlid: string;
  readonly name: ThTranslatedText;
  readonly countryCode: string;
  readonly rootReportXmlid: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly ThReportColumn[];
  readonly lines: readonly ThReportLine[];
}

const bi = (en: string, th: string): ThTranslatedText => ({ en_US: en, th_TH: th });

const expr = (
  label: string,
  engine: ThReportEngine,
  formula: string,
  extra: Omit<ThReportExpression, 'label' | 'engine' | 'formula'> = {},
): ThReportExpression => ({ label, engine, formula, ...extra });

const line = (
  xmlid: string,
  code: string | null,
  name: ThTranslatedText,
  parentXmlid: string | null,
  expressions: readonly ThReportExpression[] = [],
  aggregationFormula?: string,
): ThReportLine => ({
  xmlid,
  code,
  name,
  parentXmlid,
  expressions,
  ...(aggregationFormula === undefined ? {} : { aggregationFormula }),
});

/**
 * The P.P. 30 report: "P.P. 30 - VAT Report" for Thailand, available by
 * country, with one Balance column. The lines are in XML order, which the
 * loader's auto_sequence turns into the report sequence.
 */
export const TH_TAX_REPORT: ThTaxReport = {
  xmlid: 'tax_report',
  name: bi('P.P. 30 - VAT Report', 'รายงานภาษี'),
  countryCode: 'TH',
  rootReportXmlid: 'account.generic_tax_report',
  allowForeignVat: true,
  availabilityCondition: 'country',
  columns: [{ name: bi('Balance', 'ยอดคงเหลือ'), expressionLabel: 'balance' }],
  lines: [
    line('tax_report_out_tax_title', null, bi('Output Tax', 'ภาษีขาย'), null),
    line(
      'tax_report_out_tax_sale',
      'OUTPUTTAX_SALEAMOUNT',
      bi('1. Sales amount', '1. ยอดขาย'),
      'tax_report_out_tax_title',
      [
        expr(
          'balance',
          'aggregation',
          'OUTPUTTAX_SALEAMOUNT.sub_balance_1 + OUTPUTTAX_SALEAMOUNT.sub_balance_2',
        ),
        expr('sub_balance_1', 'tax_tags', '-PP30_sale'),
        expr('sub_balance_2', 'tax_tags', 'PP30_sale_rev'),
      ],
    ),
    line(
      'tax_report_out_tax_less_sales_0_rate',
      'OUTPUTTAX_SALE_ZERO',
      bi('2. Less sales subject to 0% tax rate', '2. หักยอดขายโดยคิดอัตราภาษี 0%'),
      'tax_report_out_tax_title',
      [expr('balance', 'tax_tags', '-PP30_sale_zero')],
    ),
    line(
      'tax_report_out_tax_less_exempted_sales',
      'OUTPUTTAX_EXEMPTED',
      bi('3. Less exempted sales', '3. หักยอดขายที่ได้รับการยกเว้น'),
      'tax_report_out_tax_title',
      [expr('balance', 'tax_tags', '-PP30_sale_exempt')],
    ),
    line(
      'tax_report_out_tax_taxable_sales_amount',
      'OUTPUTTAX_TAXABLESALE',
      bi('4. Taxable sales amount(1. -2. -3.)', '4. ยอดขายที่ต้องเสียภาษี(1. -2. -3.)'),
      'tax_report_out_tax_title',
      [],
      'OUTPUTTAX_SALEAMOUNT.balance-(OUTPUTTAX_SALE_ZERO.balance+OUTPUTTAX_EXEMPTED.balance)',
    ),
    line(
      'tax_report_out_tax',
      'OUTPUTTAX_TAX',
      bi('5. Output tax', '5. ภาษีขาย'),
      'tax_report_out_tax_title',
      [expr('balance', 'tax_tags', '-PP30_tax_output')],
    ),
    line('tax_report_input_tax_title', 'INPUTTAX', bi('Input Tax', 'ภาษีซื้อ'), null),
    line(
      'tax_report_input_tax_purchase_from_out_tax',
      '6_PURCHASE_AMOUNT_THAT_IS_ENTITLED_TO_DEDUCTION_OF_INPUT_TAX_FROM_OUTPUT_TAX_IN_TAX_COMPUTATION',
      bi(
        '6. Purchase amount that is entitled to deduction of input tax from output tax in tax computation',
        '6. จำนวนเงินซื้อที่มีสิทธิ์ได้รับการหักภาษีซื้อ จากภาษีขายในการคำนวณภาษี',
      ),
      'tax_report_input_tax_title',
      [expr('balance', 'tax_tags', 'PP30_purchase_deductible')],
    ),
    line(
      'tax_report_input_tax',
      'INPUTTAX_TAX',
      bi(
        '7. Input tax (according to invoice of purchase amount in 6.)',
        '7. ภาษีซื้อ (ตามใบแจ้งหนี้ของจำนวนการซื้อในข้อ 6. )',
      ),
      'tax_report_input_tax_title',
      [expr('balance', 'tax_tags', 'PP30_tax_input')],
    ),
    line('tax_report_vat', null, bi('Value Added Tax', 'ภาษีมูลค่าเพิ่ม'), null),
    line(
      'tax_report_vat_payable',
      '8_TAX_PAYABLE',
      bi('8. Tax payable (if 5. is greater than 7.)', '8. ภาษีที่ต้องชำระ (ถ้า 5. มากกว่า 7. )'),
      'tax_report_vat',
      [
        expr('balance', 'aggregation', 'OUTPUTTAX_TAX.balance - INPUTTAX_TAX.balance', {
          subformula: 'if_above(THB(0))',
        }),
      ],
    ),
    line(
      'tax_report_vat_excess',
      '9_VAT_EXCESS',
      bi('9. Excess tax payable (if 5. is less than 7.)', '9. ภาษีเกินที่ต้องชำระ (ถ้า 5. น้อยกว่า 7. )'),
      'tax_report_vat',
      [
        expr('balance', 'aggregation', 'INPUTTAX_TAX.balance - OUTPUTTAX_TAX.balance', {
          subformula: 'if_above(THB(0))',
        }),
      ],
    ),
    line(
      'tax_report_vat_payment_last_period',
      '10_EXCESS_CARRIED_FORWARD',
      bi('10. Excess tax payment carried forward from last period', '10. ภาษีส่วนเกินถูกยกมาจากงวดก่อน'),
      'tax_report_vat',
      [
        expr('_applied_carryover_balance', 'external', 'most_recent', {
          dateScope: 'previous_return_period',
        }),
        expr('tag', 'tax_tags', 'PP30_tax_excess'),
        expr(
          'balance',
          'aggregation',
          '10_EXCESS_CARRIED_FORWARD._applied_carryover_balance + 10_EXCESS_CARRIED_FORWARD.tag',
        ),
      ],
    ),
    line('tax_report_net_vat', null, bi('Net Tax', 'ภาษีสุทธิ'), null),
    line(
      'tax_report_net_vat_payable',
      '11_NET_TAX_PAYABLE_IF_8_IS_GREATER_THAN_10',
      bi(
        '11. Net tax payable (if 8. is greater than 10.)',
        '11. ภาษีสุทธิที่ต้องชำระ (ถ้า 8. มากกว่า 10.)',
      ),
      'tax_report_net_vat',
      [
        expr(
          'balance',
          'aggregation',
          '8_TAX_PAYABLE.balance - 10_EXCESS_CARRIED_FORWARD.balance',
          { subformula: 'if_above(THB(0))' },
        ),
      ],
    ),
    line(
      'tax_report_net_vat_excess',
      '12_NET_VAT_EXCESS',
      bi(
        '12. Net excess tax payable ((if 10. is greater than 8.) or (9. plus 10.))',
        '12. ภาษีสุทธิส่วนเกินที่ต้องชำระ ((ถ้า 10. มากกว่า 8.) หรือ (9. บวก 10.))',
      ),
      'tax_report_net_vat',
      [
        expr(
          'net_vat_payable',
          'aggregation',
          '10_EXCESS_CARRIED_FORWARD.balance - 8_TAX_PAYABLE.balance',
          { subformula: 'if_above(THB(0))' },
        ),
        expr('net_vat_excess', 'aggregation', '9_VAT_EXCESS.balance', {
          subformula: 'if_other_expr_above(9_VAT_EXCESS.balance, THB(0))',
        }),
        expr(
          'balance',
          'aggregation',
          '12_NET_VAT_EXCESS.net_vat_payable + 12_NET_VAT_EXCESS.net_vat_excess',
        ),
        expr('_carryover_balance', 'aggregation', '12_NET_VAT_EXCESS.balance', {
          carryoverTarget: '10_EXCESS_CARRIED_FORWARD._applied_carryover_balance',
        }),
      ],
    ),
  ],
};

/** The line with this code, or undefined. */
export function thReportLineByCode(code: string): ThReportLine | undefined {
  return TH_TAX_REPORT.lines.find((item) => item.code === code);
}
