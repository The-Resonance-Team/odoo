// Pure port of the SK overrides of account.move taxable-supply-date computes.
//
// Source: odoo-old/addons/l10n_sk/models/account_move.py (Odoo 20 @
// 67611077d3ee:9-18). Only the SK branch is modelled: Odoo runs super()
// first, which may set the date from other fields, and these functions
// describe what the SK override changes afterwards.

export interface SkTaxableSupplyInput {
  /** `country_code`: the move's accounting country code. */
  readonly countryCode: string | null;
  /** The value after the generic compute, before the SK override. */
  readonly taxableSupplyDate: string | null;
  readonly invoiceDate: string | null;
}

/**
 * `_compute_taxable_supply_date` (:9-13): on a Slovak move without a taxable
 * supply date, the invoice date becomes it; otherwise the value is unchanged.
 */
export function skTaxableSupplyDate(input: SkTaxableSupplyInput): string | null {
  if (input.countryCode === 'SK' && !input.taxableSupplyDate) return input.invoiceDate;
  return input.taxableSupplyDate;
}

/** `_compute_show_taxable_supply_date` (:15-18): shown exactly on Slovak moves. */
export function skShowTaxableSupplyDate(countryCode: string | null): boolean {
  return countryCode === 'SK';
}
