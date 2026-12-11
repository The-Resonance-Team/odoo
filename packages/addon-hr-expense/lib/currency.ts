// Pure ports of the hr.expense currency computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned 67611077d3ee)
//   _compute_currency_id          :373-377
//   _get_default_currency_rate    :466-474
//   _set_expense_currency_rate    :476-478
//   _compute_currency_rate        :480-500
//   _compute_is_multiple_currency :502-507
// plus res.currency._get_conversion_rate (res_currency.py:348-357) and
// _compute_current_rate (:225-240), resolved through pkg-currency rates.
// Recordsets, companies, context and translations stay in the caller.

import { selectRate } from '@odoo/pkg-currency';
import { floatRepr } from '@odoo/pkg-tax';

import type { RateRow } from '@odoo/pkg-currency';

export interface CurrencyIdValues {
  readonly productHasCost: boolean;
  readonly state: string | null;
  readonly companyCurrencyId: number | null;
  /** The current `currency_id`; kept when the branch does not apply. */
  readonly currencyId: number | null;
}

/**
 * _compute_currency_id (:373-377): a draft expense of a product with a cost
 * uses the company currency; otherwise the field keeps its value.
 */
export function computeCurrencyId(values: CurrencyIdValues): number | null {
  if (values.productHasCost && values.state === 'draft') return values.companyCurrencyId;
  return values.currencyId;
}

export interface IsMultipleCurrencyValues {
  readonly currencyId: number | null;
  readonly companyCurrencyId: number | null;
  readonly envCompanyCurrencyId: number | null;
}

/**
 * _compute_is_multiple_currency (:502-507): the expense currency differs from
 * the company currency (both fall back to the environment company currency).
 */
export function computeIsMultipleCurrency(values: IsMultipleCurrencyValues): boolean {
  const expenseCurrency =
    values.currencyId ?? values.companyCurrencyId ?? values.envCompanyCurrencyId;
  const companyCurrency = values.companyCurrencyId ?? values.envCompanyCurrencyId;
  return expenseCurrency !== companyCurrency;
}

export interface DefaultCurrencyRateValues {
  /** `currency_id`, null for Odoo's False. */
  readonly fromCurrencyId: bigint | null;
  /** `company_currency_id`, null for Odoo's False. */
  readonly toCurrencyId: bigint | null;
  readonly rateRows: readonly RateRow[];
  /** `company.root_id.id`; rates only live on the root company. */
  readonly rootCompanyId: bigint;
  /** `expense.date` or the context today, as an ISO day. */
  readonly day: string;
}

/**
 * _get_default_currency_rate (:466-474): res.currency._get_conversion_rate
 * (res_currency.py:348-357), i.e. the inverse of the selected rate ratio
 * (_compute_current_rate :225-240). A missing currency or the same currency
 * gives 1, like Odoo's early return.
 */
export function getDefaultCurrencyRate(values: DefaultCurrencyRateValues): number {
  if (values.fromCurrencyId === null || values.toCurrencyId === null) return 1;
  if (values.fromCurrencyId === values.toCurrencyId) return 1;
  const from = selectRate(values.rateRows, values.fromCurrencyId, values.rootCompanyId, values.day);
  const to = selectRate(values.rateRows, values.toCurrencyId, values.rootCompanyId, values.day);
  // res_currency.py:234-235: rate = from.rate / to.rate; inverse_rate = 1 / rate.
  return 1 / (from.rate / to.rate);
}

export interface CurrencyRateValues {
  readonly isMultipleCurrency: boolean;
  readonly totalAmount: number;
  readonly totalAmountCurrency: number;
  /** _get_default_currency_rate(date_today), used when the currency total is zero. */
  readonly defaultRate: number;
  readonly currencyName: string | null;
  readonly companyCurrencyName: string | null;
}

export interface CurrencyRateResult {
  readonly currencyRate: number;
  /** Odoo's label, null for Odoo's False. */
  readonly labelCurrencyRate: string | null;
}

/**
 * _compute_currency_rate (:480-500): in a foreign currency the rate is the
 * company total over the currency total, or the default rate without a
 * currency total; the label is "1 <expense currency> = <rate> <company
 * currency>" with the rate at 6 digits. In the company currency the rate is 1
 * and the label is cleared.
 */
export function computeCurrencyRate(values: CurrencyRateValues): CurrencyRateResult {
  if (!values.isMultipleCurrency) return { currencyRate: 1.0, labelCurrencyRate: null };
  const currencyRate = values.totalAmountCurrency
    ? values.totalAmount / values.totalAmountCurrency
    : values.defaultRate;
  const companyCurrency = values.companyCurrencyName ?? '';
  const expenseCurrency = values.currencyName ?? companyCurrency;
  return {
    currencyRate,
    labelCurrencyRate: `1 ${expenseCurrency} = ${floatRepr(currencyRate, 6)} ${companyCurrency}`,
  };
}
