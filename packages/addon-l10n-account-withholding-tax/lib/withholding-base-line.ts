/**
 * `account.withholding.line._prepare_base_line_for_taxes_computation`
 * (models/account_withholding_line.py:311-346): one withholding line becomes a
 * tax base line for the payment entry, with the manual amounts Odoo uses to
 * keep a manually adjusted line as posted.
 */

import { roundCurrency } from '@odoo/pkg-currency';

import type { BaseLineInput, CurrencyInput, TaxInput } from '@odoo/pkg-tax';

/** Input of `prepareWithholdingBaseLine`. */
export interface WithholdingBaseLineValues {
  /** `line.id`, used as the computation key. */
  readonly id: number;
  /** `line.name`: the manual tax line name. */
  readonly name: string | null;
  readonly baseAmount: number;
  readonly amount: number;
  readonly tax: TaxInput;
  /** `line.comodel_currency_id`. */
  readonly currency: CurrencyInput;
  /** `line.comodel_company_currency_id`. */
  readonly companyCurrency: CurrencyInput;
  readonly accountId: number | null;
  readonly paymentType: 'inbound' | 'outbound';
  readonly isRefund: boolean;
  /** `res.currency._get_conversion_rate(company currency, line currency, company, date)`. */
  readonly conversionRate: number;
  readonly partnerId?: number | null;
}

/** The manual amounts of one tax, as Odoo's `manual_tax_amounts` entry. */
export interface WithholdingManualTaxAmounts {
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
}

/** What `prepareWithholdingBaseLine` prepared. */
export interface WithholdingBaseLineResult {
  /** The pkg-tax base line. */
  readonly baseLine: BaseLineInput;
  /** `base_line['sign']`: +1 for an inbound payment, -1 for an outbound one. */
  readonly sign: number;
  /** `base_line['computation_key']`: the line id as a string. */
  readonly computationKey: string;
  /** `base_line['manual_tax_line_name']`. */
  readonly manualTaxLineName: string | null;
  /** `base_line['manual_total_excluded_currency']`. */
  readonly manualTotalExcludedCurrency: number;
  /** `base_line['manual_total_excluded']`. */
  readonly manualTotalExcluded: number;
  /** `base_line['manual_tax_amounts']`, keyed by tax id as a string like Odoo. */
  readonly manualTaxAmounts: Readonly<Record<string, WithholdingManualTaxAmounts>>;
}

/**
 * `_prepare_base_line_for_taxes_computation`
 * (models/account_withholding_line.py:311-346): one withholding line becomes a
 * tax base line in the payment currency at the conversion rate, signed by the
 * payment type, carrying the actual line amounts as manual amounts so a manual
 * adjustment is what gets posted.
 *
 * The pkg-tax base line keeps only the fields the tax engine reads; the manual
 * amounts are returned next to it because pkg-tax does not port manual amounts
 * (a documented gap).
 */
export function prepareWithholdingBaseLine(
  values: WithholdingBaseLineValues,
): WithholdingBaseLineResult {
  const rate = values.conversionRate;
  const sign = values.paymentType === 'inbound' ? 1 : -1;
  const toCompany = (amount: number): number =>
    rate ? roundCurrency(amount / rate, values.companyCurrency.rounding) : 0.0;
  const manualTaxAmounts: Record<string, WithholdingManualTaxAmounts> = {
    [String(values.tax.id)]: {
      baseAmountCurrency: values.baseAmount,
      baseAmount: toCompany(values.baseAmount),
      taxAmountCurrency: -values.amount,
      taxAmount: toCompany(-values.amount),
    },
  };
  return {
    baseLine: {
      id: values.id,
      priceUnit: values.baseAmount,
      quantity: 1.0,
      taxes: [values.tax],
      currency: values.currency,
      rate,
      isRefund: values.isRefund,
      accountId: values.accountId,
      partnerId: values.partnerId ?? null,
      calculateWithholdingTaxes: true,
    },
    sign,
    computationKey: String(values.id),
    manualTaxLineName: values.name,
    manualTotalExcludedCurrency: values.baseAmount,
    manualTotalExcluded: toCompany(values.baseAmount),
    manualTaxAmounts,
  };
}
