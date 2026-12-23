import type { RoundingMethodInput, TaxInput } from '@odoo/pkg-tax';

import { earningsScaleTaxAmount, type EarningsScaleLine } from './earnings-scale';
import { isEarningsRegime } from './tax-regime';
import type { TaxUse, WithholdingTaxType } from './types';
import { applyWithholdingTax } from './withholding-tax';

/** The account.withholding.line values that select Odoo's AR branch. */
export interface ArWithholdingLineValues {
  /** `line.country_code`. */
  readonly countryCode: string | null;
  /** `line.tax_id.type_tax_use`. */
  readonly typeTaxUse: TaxUse;
}

/**
 * `_compute_amount`'s AR branch (account_withholding_line.py:9-14) only takes
 * purchase taxes:
 * `ar_lines = self.filtered(lambda l: l.country_code == 'AR' and l.tax_id.type_tax_use == 'purchase')`.
 * A sale withholding keeps the generic l10n_account_withholding_tax computation,
 * which belongs to that addon and is not ported here.
 */
export function isArPurchaseWithholding(line: ArWithholdingLineValues): boolean {
  return line.countryCode === 'AR' && line.typeTaxUse === 'purchase';
}

/** Input of `computeArWithholdingAmount`; every ARS amount is in the company currency. */
export interface ArWithholdingAmountInput {
  /** `line.base_amount`, in the line currency. */
  readonly baseAmount: number;
  /** `line.tax_id.l10n_ar_withholding_tax_type`. */
  readonly withholdingTaxType: WithholdingTaxType | null;
  /** `line.tax_id`, as pkg-tax reads it. */
  readonly tax: TaxInput;
  /** `line.tax_id.l10n_ar_non_taxable_amount`, in ARS. */
  readonly nonTaxableAmount: number;
  /** `line.tax_id.l10n_ar_minimum_threshold`. */
  readonly minimumThreshold: number;
  /** `line.tax_id.l10n_ar_scale_id.line_ids`; required by 'earnings_scale'. */
  readonly scaleLines?: readonly EarningsScaleLine[] | null;
  /** The accumulation's `base`, from `_l10n_ar_get_period_accumulation`; 0 without a partner or regime. */
  readonly samePeriodBase?: number;
  /** The same accumulation's `withheld`. */
  readonly samePeriodWithheld?: number;
  /**
   * `company_currency._convert(..., to_currency=ARS, ...)` for the accumulation
   * amounts, which Odoo returns in the company currency. Omit when the company
   * currency is ARS (the normal Argentine case).
   */
  readonly convertAccumulationToArs?: (amount: number) => number;
  /** `line_currency._convert(..., to_currency=ARS, ...)`, rounded like Odoo's `_convert`. */
  readonly convertToArs: (amount: number) => number;
  /** `ARS._convert(..., to_currency=line_currency, ...)`. */
  readonly convertFromArs: (amount: number) => number;
  /** `company.tax_calculation_rounding_method`. */
  readonly roundingMethod: RoundingMethodInput;
  /** `res.currency.rounding` of the line currency; Odoo's default is 0.01. */
  readonly precisionRounding?: number;
}

/** What `computeArWithholdingAmount` computed, including the intermediate ARS values. */
export interface ArWithholdingAmountResult {
  /** The ARS base the tax is levied on, after accumulation and the non-taxable amount. */
  readonly netAmountArs: number;
  /** The ARS amount withheld, after what was already withheld this month and the minimum. */
  readonly taxAmountArs: number;
  /** `line.amount`, converted back to the line currency. */
  readonly amount: number;
}

/**
 * The AR branch of `_compute_amount` (account_withholding_line.py:14-49):
 * - the base is converted to ARS because the scales and non-taxable amounts are
 *   ARCA tables in pesos;
 * - an earnings regime adds what the partner already accumulated this month to
 *   the base and subtracts what it already withheld from the tax;
 * - the non-taxable amount is taken off, never below zero;
 * - the scale brackets replace the rate of a 'earnings_scale' tax, every other
 *   regime applies its rate through `_l10n_ar_apply_withholding_tax`;
 * - a tax below the minimum threshold is zero;
 * - the result is converted back to the line currency.
 *
 * The partner lookup and the accumulation search are database work; the caller
 * supplies their result (0 when there is no partner or no earnings regime).
 */
export function computeArWithholdingAmount(
  input: ArWithholdingAmountInput,
): ArWithholdingAmountResult {
  const convertAccumulation = input.convertAccumulationToArs ?? ((amount: number) => amount);
  let netAmountArs = input.convertToArs(input.baseAmount);
  let samePeriodWithheld = 0;
  if (isEarningsRegime(input.withholdingTaxType)) {
    netAmountArs += convertAccumulation(input.samePeriodBase ?? 0);
    samePeriodWithheld = convertAccumulation(input.samePeriodWithheld ?? 0);
  }
  netAmountArs = Math.max(0, netAmountArs - input.nonTaxableAmount);

  let taxAmountArs: number;
  if (input.withholdingTaxType === 'earnings_scale') {
    if (!input.scaleLines) {
      throw new Error('an earnings scale withholding needs its scale lines');
    }
    taxAmountArs = earningsScaleTaxAmount(input.scaleLines, netAmountArs);
  } else {
    taxAmountArs = applyWithholdingTax({
      tax: input.tax,
      baseAmount: netAmountArs,
      roundingMethod: input.roundingMethod,
      precisionRounding: input.precisionRounding,
    });
  }
  // What was already withheld this month has been levied on that same accumulated base.
  taxAmountArs -= samePeriodWithheld;
  if (input.minimumThreshold > taxAmountArs) taxAmountArs = 0;
  return { netAmountArs, taxAmountArs, amount: input.convertFromArs(taxAmountArs) };
}
