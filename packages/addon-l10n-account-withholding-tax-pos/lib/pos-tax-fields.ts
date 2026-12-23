// Pure port of the POS tax data fields of l10n_account_withholding_tax_pos.
//
// Source: odoo-old/addons/l10n_account_withholding_tax_pos/models/account_tax.py
// (Odoo 20 @ 67611077d3ee). The ORM recordset, the POS data read pipeline and
// the asset bundle stay in the caller.

/**
 * `account.tax.is_withholding_tax`, the field this addon adds to the POS
 * payload (l10n_account_withholding_tax/models/account_tax.py:13-16). It is a
 * Boolean: a withholding tax does not affect the amount due until it is
 * applied via the Pay button.
 */
export const POS_WITHHOLDING_TAX_FIELD = 'is_withholding_tax';

/** The loaded `account.tax` POS payload, reduced to the field this addon adds. */
export interface PosTaxData {
  /** Odoo Boolean; absent reads as false, like the field's default. */
  readonly is_withholding_tax?: boolean;
}

/**
 * `_load_pos_data_fields` (models/account_tax.py:8-13): the fields the POS
 * reads on `account.tax` are the ones `super()` returns plus
 * `is_withholding_tax`, so that the flag is available to
 * `batch_for_taxes_computation` on the client. The `config` argument is
 * unused. Odoo appends to the `super()` list in place and returns it; this
 * returns a new list with the same values. The append is unconditional, so a
 * base list that already contains the field gets it twice, as in Odoo.
 */
export function posTaxDataFields(baseFields: readonly string[]): string[] {
  return [...baseFields, POS_WITHHOLDING_TAX_FIELD];
}

/**
 * Reads the loaded flag. Odoo's Boolean is false when unset, and the POS
 * client tests it for truthiness (`!t.is_withholding_tax`), so any truthy
 * value counts.
 */
export function isWithholdingTax(tax: PosTaxData): boolean {
  return Boolean(tax.is_withholding_tax);
}
