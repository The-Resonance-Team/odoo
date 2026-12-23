import { roundCurrency } from '@odoo/pkg-currency';
import { computeAll, type RoundingMethodInput, type TaxInput } from '@odoo/pkg-tax';

/** Input of `applyWithholdingTax`. */
export interface WithholdingTaxApplication {
  /** The withholding tax, as pkg-tax reads an account.tax. */
  readonly tax: TaxInput;
  /** The amount the tax is levied on, in the currency of the computation. */
  readonly baseAmount: number;
  /** `company.tax_calculation_rounding_method`. */
  readonly roundingMethod: RoundingMethodInput;
  /** `res.currency.rounding`; Odoo's default is 0.01. */
  readonly precisionRounding?: number;
}

/**
 * `_l10n_ar_apply_withholding_tax` (account_withholding_line.py:51-68): the
 * tax amount the generic tax engine computes over a custom base, negated.
 * Odoo prepares a base line from the withholding line with
 * `calculate_withholding_taxes=True`, adds its tax details and rounds them as
 * the company does. A withholding tax carries a negative amount, so the
 * negated tax amount is the amount withheld.
 *
 * pkg-tax returns unrounded tax amounts for `round_globally` (document
 * rounding is the caller's); this computation has a single line, so Odoo's
 * document rounding is that amount at the currency precision.
 */
export function applyWithholdingTax(input: WithholdingTaxApplication): number {
  const precisionRounding = input.precisionRounding ?? 0.01;
  const result = computeAll({
    priceUnit: input.baseAmount,
    quantity: 1,
    taxes: [input.tax],
    precisionRounding,
    roundingMethod: input.roundingMethod,
    // l10n_account_withholding_tax filters withholding taxes unless the base
    // line asks for them; Odoo's line does (calculate_withholding_taxes=True).
    enabledOptions: ['withholding-taxes-excluded-from-totals'],
    calculateWithholdingTaxes: true,
  });
  const taxData = result.taxesData[0];
  if (!taxData) throw new Error(`tax ${input.tax.id} produced no tax data`);
  const taxAmount =
    input.roundingMethod === 'round_globally'
      ? roundCurrency(taxData.taxAmount, precisionRounding)
      : taxData.taxAmount;
  // A zero tax amount negated is -0; Odoo has no such distinction, return plain 0.
  return taxAmount === 0 ? 0 : -taxAmount;
}
