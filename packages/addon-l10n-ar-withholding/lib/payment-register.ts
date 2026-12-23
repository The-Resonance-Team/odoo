import { compareCurrencyAmounts, isCurrencyZero } from '@odoo/pkg-currency';

import type { WithholdMode } from './payment';
import type { WithholdingTaxType } from './types';

/** Input of `arPercentagePaidFactor`. */
export interface ArPaidFactorValues {
  readonly countryCode: string | null;
  readonly withhold: WithholdMode;
  /** `_get_total_amounts_to_pay(batches)['full_amount']`. */
  readonly residualAmount: number;
  /** `_get_total_amount_in_wizard_currency()`. */
  readonly invoiceAmount: number;
}

/**
 * The Argentine override of `_compute_comodel_percentage_paid_factor`
 * (account_payment_register_withholding_line.py:8-23): the generic factor
 * prorates on withholding taxes declared on the invoice lines, which Argentina
 * never declares, so a withholding-only payment uses the residual share
 * instead. Returns null when the generic factor applies (not AR, not
 * withholding-only); Odoo then leaves `super()`'s value.
 */
export function arPercentagePaidFactor(values: ArPaidFactorValues): number | null {
  if (values.countryCode !== 'AR' || values.withhold !== 'withhold') return null;
  return values.residualAmount && values.invoiceAmount
    ? Math.abs(values.residualAmount / values.invoiceAmount)
    : 1.0;
}

/** One move whose settled amounts a withholding line is levied on. */
export interface WithholdingBaseAmountMove {
  /** `move.amount_total`. */
  readonly amountTotal: number;
  /** `move.amount_untaxed`. */
  readonly amountUntaxed: number;
}

/** Input of `computeWithholdingBaseAmount`. */
export interface WithholdingBaseAmountValues {
  readonly countryCode: string | null;
  /** `line.tax_id.l10n_ar_withholding_tax_type`; null when the line has no tax. */
  readonly withholdingTaxType: WithholdingTaxType | null;
  /** Whether `line.tax_id` is set (the Odoo loop filters on it). */
  readonly hasTax: boolean;
  /** `line.comodel_percentage_paid_factor`. */
  readonly percentagePaidFactor: number;
  /** The distinct moves of `payment_register_id.line_ids.move_id`. */
  readonly moves: readonly WithholdingBaseAmountMove[];
  /** `move.currency_id._convert(amount, line currency, company, date)`. */
  readonly convert: (amount: number) => number;
}

/**
 * `_compute_base_amount`'s Argentine override
 * (account_payment_register_withholding_line.py:25-44): the base is what the
 * settled moves are worth, untaxed for most regimes and VAT-included for
 * 'iibb_total', in the line currency, times the paid factor. Returns null when
 * the generic compute applies (not AR, or a line without tax).
 */
export function computeWithholdingBaseAmount(values: WithholdingBaseAmountValues): number | null {
  if (values.countryCode !== 'AR' || !values.hasTax) return null;
  const leviedOn = values.moves.reduce(
    (total, move) =>
      total +
      values.convert(
        values.withholdingTaxType === 'iibb_total' ? move.amountTotal : move.amountUntaxed,
      ),
    0,
  );
  return leviedOn * values.percentagePaidFactor;
}

/** One withholding line the regime recomputation reads. */
export interface RegimeWithholdingLineRef {
  readonly lineId: bigint;
  readonly taxId: bigint;
}

/** What `_compute_withholding_line_ids` changes on the wizard. */
export interface RegimeWithholdingLinesDiff {
  /** Lines to delete (their regime no longer applies at the payment date). */
  readonly outdatedLineIds: readonly bigint[];
  /** Taxes to add a line for (the partner's regime at the payment date). */
  readonly missingTaxIds: readonly bigint[];
}

/**
 * The diff of `_compute_withholding_line_ids`
 * (account_payment_register.py:151-183): the lines whose tax left the
 * partner's regime set are deleted, the regime taxes without a line are
 * created. When the partner is in no regime Odoo keeps every line, hand
 * encoded ones included.
 */
export function diffRegimeWithholdingLines(values: {
  readonly currentLines: readonly RegimeWithholdingLineRef[];
  readonly allRegimeTaxIds: readonly bigint[];
  readonly taxesAtDateIds: readonly bigint[];
}): RegimeWithholdingLinesDiff {
  if (values.allRegimeTaxIds.length === 0) {
    return { outdatedLineIds: [], missingTaxIds: [] };
  }
  const atDate = new Set(values.taxesAtDateIds);
  const current = new Set(values.currentLines.map((line) => line.taxId));
  return {
    outdatedLineIds: values.currentLines
      .filter((line) => !atDate.has(line.taxId))
      .map((line) => line.lineId),
    missingTaxIds: values.taxesAtDateIds.filter((taxId) => !current.has(taxId)),
  };
}

/** Input of `convergeAmountToCheckTotal`. */
export interface ConvergeAmountValues {
  /** The amount to start from (`wizard.amount`). */
  readonly amount: number;
  /** `wizard.partner_type`: only supplier payments are adjusted against their checks. */
  readonly partnerType: 'supplier' | 'customer';
  /** What the checks are worth (`wizard.l10n_latam_checks_amount`). */
  readonly checksAmount: number;
  /**
   * The net amount left after the withholdings of an amount
   * (`wizard.withholding_net_amount`). Must be pure: Odoo recomputes it on
   * every assignment of `wizard.amount`.
   */
  readonly netAmountFor: (amount: number) => number;
  /** `res.currency.rounding` of the wizard currency. */
  readonly currencyRounding: number;
  /** Odoo's loop bound; 200 in the source. */
  readonly maxIterations?: number;
}

/** The amount the secant method kept, and whether it converged. */
export interface ConvergeAmountResult {
  readonly amount: number;
  readonly converged: boolean;
}

/**
 * The secant adjustment of `_compute_amount`
 * (account_payment_register.py:30-69): withholdings derive from the amount, so
 * the amount whose net matches a fixed check total cannot be set directly. It
 * starts from the residual, walks a secant step per iteration, and keeps the
 * original amount when it does not converge within the loop bound.
 */
export function convergeAmountToCheckTotal(values: ConvergeAmountValues): ConvergeAmountResult {
  const isZero = (amount: number) => isCurrencyZero(amount, values.currencyRounding);
  const maxIterations = values.maxIterations ?? 200;
  const originalAmount = values.amount;
  let amount = values.amount;
  const net = () => values.netAmountFor(amount);

  // Odoo skips the adjustment for a non-supplier, a zero check total, or a net
  // that already matches the checks at the currency rounding.
  if (
    values.partnerType !== 'supplier' ||
    isZero(values.checksAmount) ||
    compareCurrencyAmounts(values.checksAmount, net(), values.currencyRounding) === 0
  ) {
    return { amount: originalAmount, converged: true };
  }

  let residual = values.checksAmount - net();
  if (residual < 0) {
    // Removing withholdings can result in an overshoot of the initial amount.
    amount = values.checksAmount;
    residual = values.checksAmount - net();
  }
  let step = residual;
  let previousNet = net();
  amount += step;

  let converged = false;
  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    residual = values.checksAmount - net();
    if (isZero(residual)) {
      converged = true;
      break;
    }
    // A step below the currency precision tells nothing about the slope: assume 1.
    const slope = isZero(step) ? 1.0 : (net() - previousNet) / step;
    if (isZero(slope)) break;
    step = Math.max(residual / slope, 0.01);
    previousNet = net();
    amount += step;
  }
  return converged ? { amount, converged } : { amount: originalAmount, converged };
}

/**
 * Re-exported so callers of `convergeAmountToCheckTotal` can decide whether the
 * check total and the net amount agree, as the wizard's adjustment warning does.
 */
export function amountsEqualAtRounding(left: number, right: number, rounding: number): boolean {
  return compareCurrencyAmounts(left, right, rounding) === 0;
}
