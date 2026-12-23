// pos.config extensions for Saudi Arabia.
//
// Sources (Odoo 20 @ 67611077d3ee):
// - odoo-old/addons/l10n_sa_pos/models/pos_config.py:11-28
// - odoo-old/addons/l10n_sa_pos/static/src/overrides/models/pos_order.js:6-8
//
// The ORM, the POS data loading and the UI stay out of scope: these functions
// decide from plain values.

/** The country code the Saudi localization keys on. */
export const SA_COUNTRY_CODE = 'SA';

/** The UserError message of pos_config.py:14. */
export const MISSING_COUNTRY_ERROR = 'You have to set a country in your company setting.';

/**
 * `open_ui` country guard (pos_config.py:11-15): returns the UserError message
 * when the company has no country, null when the register may open.
 */
export function openUiCountryError(countryCode: string | false | null | undefined): string | null {
  return countryCode ? null : MISSING_COUNTRY_ERROR;
}

/** `isSACompany` (pos_order.js:6-8): the company country is Saudi Arabia. */
export function isSaCompany(countryCode: string | false | null | undefined): boolean {
  return countryCode === SA_COUNTRY_CODE;
}

/** One `ir.model.fields.selection` row, as the popup reads it. */
export type ZatcaRefundReason = { value: string; name: string };

/**
 * `_load_pos_data_read` (pos_config.py:17-28): for a Saudi company the POS
 * data gets `_zatca_refund_reasons`, the selection rows of
 * `account.move.l10n_sa_reason` mapped to `{ value, name }`. Returns undefined
 * when the company is not Saudi (the key is not set).
 *
 * The `if data` guard is the caller's: the function only maps the selection.
 */
export function zatcaRefundReasons(
  countryCode: string | false | null | undefined,
  selection: ReadonlyArray<ZatcaRefundReason>,
): ZatcaRefundReason[] | undefined {
  if (countryCode !== SA_COUNTRY_CODE) {
    return undefined;
  }
  return selection.map(({ value, name }) => ({ value, name }));
}
