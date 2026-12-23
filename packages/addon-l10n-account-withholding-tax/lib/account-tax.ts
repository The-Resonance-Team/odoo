/**
 * `account.tax` extensions of l10n_account_withholding_tax.
 *
 * The tax computation override (`_add_tax_details_in_base_line`) is ported
 * elsewhere: it is the `withholding-taxes-excluded-from-totals` option of
 * `@odoo/pkg-tax` (see `packages/pkg-tax/lib/tax-options.ts`). This module
 * keeps the configuration onchanges, the constraint and the label override.
 */

/** The `account.tax` values the withholding onchanges read. */
export interface WithholdingTaxOnchangeValues {
  /** `account.tax.amount`; a withholding tax is stored as a negative percentage. */
  readonly amount: number;
  readonly isWithholdingTax: boolean;
}

/** What `_onchange_is_withholding_tax` writes on the tax. */
export interface WithholdingTaxOnchangeResult {
  readonly amount: number;
  /** Only set when the withholding flag is turned on. */
  readonly taxExigibility?: 'on_invoice';
  /** Only set when the withholding flag is turned on. */
  readonly priceIncludeOverride?: 'tax_excluded';
}

/**
 * `_onchange_is_withholding_tax` (models/account_tax.py:29-37): turning the
 * flag on forces on-invoice exigibility, tax-excluded prices and a negative
 * amount; turning it off restores the absolute amount and leaves the other
 * fields untouched.
 */
export function onchangeIsWithholdingTax(
  values: WithholdingTaxOnchangeValues,
): WithholdingTaxOnchangeResult {
  if (values.isWithholdingTax) {
    return {
      taxExigibility: 'on_invoice',
      priceIncludeOverride: 'tax_excluded',
      amount: -Math.abs(values.amount),
    };
  }
  return { amount: Math.abs(values.amount) };
}

/**
 * `_onchange_amount` (models/account_tax.py:39-43): a positive amount resets
 * the withholding flag (the flag field is hidden in that case). Returns the new
 * flag, or null when nothing changes.
 */
export function onchangeAmount(amount: number): boolean | null {
  return amount > 0 ? false : null;
}

/**
 * `_check_amount_type` (models/account_tax.py:45-50): a withholding tax
 * cannot be a group of taxes nor a price-included percentage. Returns Odoo's
 * UserError message instead of raising; the constraint trigger is not ported.
 */
export function checkWithholdingTaxAmountType(tax: {
  readonly isWithholdingTax: boolean;
  readonly amountType: string;
}): string | null {
  if (tax.isWithholdingTax && (tax.amountType === 'group' || tax.amountType === 'division')) {
    return "Withholding On Payment taxes cannot use the 'Group of Taxes' or the 'Percentage Tax Included' computations.";
  }
  return null;
}

/** The `account.tax` values `_compute_tax_label` reads. */
export interface WithholdingTaxLabelValues {
  readonly isWithholdingTax: boolean;
  /** `account.tax.invoice_label`; Odoo's False is null. */
  readonly invoiceLabel: string | null;
  /** `account.tax.name`. */
  readonly name: string;
}

/**
 * `_compute_tax_label` (models/account_tax.py:56-67): a withholding tax uses
 * its invoice label verbatim, with no fallback to the tax name, so the user
 * decides whether it shows in reports. `baseLabel` is the `account` result for
 * the other taxes, which the withholding override leaves untouched.
 */
export function computeTaxLabel(
  tax: WithholdingTaxLabelValues,
  baseLabel: (name: string) => string,
): string | null {
  return tax.isWithholdingTax ? tax.invoiceLabel : baseLabel(tax.name);
}
