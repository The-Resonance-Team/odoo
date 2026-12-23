/**
 * Pure behavior of `account.withholding.line` amounts
 * (models/account_withholding_line.py): the original/base/tax amount computes,
 * the account default, the two constraints and the refund decision. The tax
 * math goes through `@odoo/pkg-tax`; ORM computes, writes and constraint
 * triggers are out of scope. Placeholder sequencing lives in `placeholder.ts`.
 */

import { compareCurrencyAmounts, roundCurrency } from '@odoo/pkg-currency';
import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type { CompanyInput, CurrencyInput, TaxInput } from '@odoo/pkg-tax';

import type { PaymentType, TaxUse } from './types';

const isTruthyId = (id: number | null | undefined): id is number =>
  id !== null && id !== undefined && id !== 0;

/** Input of `computeOriginalAmounts`. */
export interface WithholdingOriginalAmountValues {
  /**
   * `line.source_currency_id`: the currency the amounts were computed in on the
   * source document. Null means the line has no source yet and the tax is
   * computed from `baseAmount`.
   */
  readonly sourceCurrencyId: number | null;
  readonly sourceBaseAmountCurrency: number;
  readonly sourceBaseAmount: number;
  readonly sourceTaxAmountCurrency: number;
  readonly sourceTaxAmount: number;
  /** `line.comodel_currency_id`; null falls back to the company currency. */
  readonly comodelCurrency: CurrencyInput | null;
  /** `line.comodel_company_currency_id`. */
  readonly comodelCompanyCurrency: CurrencyInput;
  /** `line.base_amount`, read by the no-source-currency branch. */
  readonly baseAmount: number;
  /** `line.tax_id`; null when unset. */
  readonly tax: TaxInput | null;
  /** `line.company_id`, for the tax computation. */
  readonly company: CompanyInput;
  /** `res.currency._get_conversion_rate(from, to, company, date)`. */
  readonly conversionRate: (fromCurrencyId: number, toCurrencyId: number) => number;
}

/** The two `original_xx_amount` values. */
export interface WithholdingOriginalAmounts {
  readonly originalBaseAmount: number;
  readonly originalTaxAmount: number;
}

/**
 * `_compute_original_amounts` (models/account_withholding_line.py:145-210):
 * converts the source amounts to the line currency. Without a source currency
 * the tax amount is computed from the current base through the tax engine (the
 * withholding tax is kept because the base line asks for withholding taxes);
 * when the source currency already is the line currency no conversion happens;
 * otherwise the rate converts source currency to company currency, or company
 * currency to line currency. Both results are rounded at the line currency.
 */
export function computeOriginalAmounts(
  values: WithholdingOriginalAmountValues,
): WithholdingOriginalAmounts {
  const lineCurrency = values.comodelCurrency ?? values.comodelCompanyCurrency;
  const companyCurrencyId = values.comodelCompanyCurrency.id;
  let rate = 1.0;
  let baseAmount: number;
  let taxAmount: number;

  if (values.sourceCurrencyId === null) {
    baseAmount = values.baseAmount;
    taxAmount = values.tax
      ? -computeWithholdingTaxAmount(values.baseAmount, values.tax, lineCurrency, values.company)
      : 0.0;
  } else if (values.sourceCurrencyId === lineCurrency.id) {
    baseAmount = values.sourceBaseAmountCurrency;
    taxAmount = values.sourceTaxAmountCurrency;
  } else if (
    values.sourceCurrencyId !== companyCurrencyId &&
    lineCurrency.id === companyCurrencyId
  ) {
    rate = values.conversionRate(values.sourceCurrencyId, companyCurrencyId);
    baseAmount = values.sourceBaseAmountCurrency;
    taxAmount = values.sourceTaxAmountCurrency;
  } else {
    rate = values.conversionRate(companyCurrencyId, lineCurrency.id);
    baseAmount = values.sourceBaseAmount;
    taxAmount = values.sourceTaxAmount;
  }
  return {
    originalBaseAmount: roundCurrency(baseAmount * rate, lineCurrency.rounding),
    originalTaxAmount: roundCurrency(taxAmount * rate, lineCurrency.rounding),
  };
}

/**
 * The tax amount of the no-source-currency branch
 * (models/account_withholding_line.py:173-184): the first tax data of one
 * withholding base line, negated. Uses the withholding tax option so the
 * withholding tax is not filtered out of its own computation.
 */
function computeWithholdingTaxAmount(
  baseAmount: number,
  tax: TaxInput,
  currency: CurrencyInput,
  company: CompanyInput,
): number {
  const [computed] = computeBaseLinesTaxDetails(
    [{ id: 0, priceUnit: baseAmount, quantity: 1.0, taxes: [tax], currency, rate: 1.0 }],
    company,
    {
      enabledOptions: ['withholding-taxes-excluded-from-totals'],
      optionContext: { calculateWithholdingTaxes: true },
    },
  );
  return computed?.taxDetails.taxesData[0]?.taxAmountCurrency ?? 0.0;
}

/** Input of `computeBaseAmount`. */
export interface WithholdingBaseAmountValues {
  readonly sourceCurrencyId: number | null;
  readonly originalBaseAmount: number;
  /** `line.comodel_percentage_paid_factor`. */
  readonly percentagePaidFactor: number;
  readonly lineCurrency: CurrencyInput;
  /** `line.base_amount` before the compute; kept when there is no source currency. */
  readonly baseAmount: number;
}

/**
 * `_compute_base_amount` (models/account_withholding_line.py:212-223): with a
 * source currency the base is the original base times the paid factor (the
 * wizard prorates installments and early payment discounts this way); without
 * one the user-entered base is kept.
 */
export function computeBaseAmount(values: WithholdingBaseAmountValues): number {
  if (values.sourceCurrencyId === null) return values.baseAmount;
  return roundCurrency(
    values.originalBaseAmount * values.percentagePaidFactor,
    values.lineCurrency.rounding,
  );
}

/** Input of `computeAmount`. */
export interface WithholdingAmountValues {
  readonly originalBaseAmount: number;
  readonly originalTaxAmount: number;
  readonly baseAmount: number;
  readonly lineCurrency: CurrencyInput;
}

/**
 * `_compute_amount` (models/account_withholding_line.py:225-236): the original
 * tax amount scaled by the current base over the original base, so a manual
 * base edit keeps the tax proportional; a zero original base gives zero.
 */
export function computeAmount(values: WithholdingAmountValues): number {
  if (!values.originalBaseAmount) return 0.0;
  return roundCurrency(
    (values.originalTaxAmount * values.baseAmount) / values.originalBaseAmount,
    values.lineCurrency.rounding,
  );
}

/**
 * `_compute_account_id` (models/account_withholding_line.py:238-245): the line
 * keeps its account, else falls back to the company's withholding tax base
 * account (the setting hides the column when it is set).
 */
export function computeDefaultAccountId(
  accountId: number | null,
  companyWithholdingTaxBaseAccountId: number | null,
): number | null {
  return isTruthyId(accountId) ? accountId : (companyWithholdingTaxBaseAccountId ?? null);
}

// ---------------------------------------------------------------------------
// Constraints
// ---------------------------------------------------------------------------

/**
 * `_constrains_base_amount` (models/account_withholding_line.py:293-298): a
 * withholding line needs a base above zero (`compare_amounts` rounds both
 * sides first). Returns Odoo's UserError message instead of raising.
 */
export function checkBaseAmount(baseAmount: number, currencyRounding: number): string | null {
  if (compareCurrencyAmounts(baseAmount, 0, currencyRounding) <= 0) {
    return 'The base amount of a withholding tax line must be above 0.';
  }
  return null;
}

/** The line values `_constrains_account_id` reads. */
export interface WithholdingAccountValues {
  readonly accountId: number | null;
  /** `line.account_id.display_name`, interpolated in the message. */
  readonly accountDisplayName: string;
}

/**
 * `_constrains_account_id` (models/account_withholding_line.py:300-305): the
 * line account cannot be a liquidity account of the payment nor the company's
 * transfer account, which would break the final entry. Returns Odoo's UserError
 * message instead of raising; the caller supplies the liquidity accounts.
 */
export function checkWithholdingAccount(
  values: WithholdingAccountValues,
  validLiquidityAccountIds: readonly number[],
  transferAccountId: number | null,
): string | null {
  const isLiquidity =
    values.accountId !== null && validLiquidityAccountIds.includes(values.accountId);
  const isTransfer = values.accountId === transferAccountId;
  if (!isLiquidity && !isTransfer) return null;
  return `The account "${values.accountDisplayName}" is not valid to use on withholding lines.`;
}

// ---------------------------------------------------------------------------
// Business decisions
// ---------------------------------------------------------------------------

/**
 * `_compute_type_tax_use` of both withholding line models
 * (models/account_payment_withholding_line.py:34-40,
 * wizards/account_payment_register_withholding_line.py:32-38): the line
 * follows its tax's side, or the payment's when it has no tax.
 */
export function computeWithholdingTypeTaxUse(values: {
  readonly taxTypeTaxUse: TaxUse | null;
  readonly paymentType: PaymentType;
}): TaxUse {
  if (values.taxTypeTaxUse !== null) return values.taxTypeTaxUse;
  return values.paymentType === 'inbound' ? 'sale' : 'purchase';
}

/**
 * `_is_refund` (models/account_withholding_line.py:547-555): a sale
 * withholding on an outbound payment, or a purchase one on an inbound payment,
 * concerns a refund; the tax repartition lines must then be the refund ones.
 */
export function isRefund(values: {
  readonly typeTaxUse: TaxUse;
  readonly comodelPaymentType: PaymentType;
}): boolean {
  return (
    (values.typeTaxUse === 'sale' && values.comodelPaymentType === 'outbound') ||
    (values.typeTaxUse === 'purchase' && values.comodelPaymentType === 'inbound')
  );
}
