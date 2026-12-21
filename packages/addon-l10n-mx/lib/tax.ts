// Pure port of the l10n_mx account.tax extension.
//
// Source: odoo-old/addons/l10n_mx/models/account_tax.py:8-34. The fields and
// their storage stay with the schema; this module carries the selections, the
// default and the compute's decision.
import { isMexicoCountryCode } from './mexico';

/** `l10n_mx_factor_type` selection, in Odoo order (account_tax.py:8-16). */
export const MX_TAX_FACTOR_TYPES = ['Tasa', 'Cuota', 'Exento'] as const;
export type MxTaxFactorType = (typeof MX_TAX_FACTOR_TYPES)[number];
/** Odoo field default (account_tax.py:15). */
export const MX_DEFAULT_TAX_FACTOR_TYPE: MxTaxFactorType = 'Tasa';

/** `l10n_mx_tax_type` selection, in Odoo order (account_tax.py:18-26). */
export const MX_SAT_TAX_TYPES = ['isr', 'iva', 'ieps', 'local'] as const;
export type MxSatTaxType = (typeof MX_SAT_TAX_TYPES)[number];

/**
 * `_compute_l10n_mx_tax_type`: every tax whose country is Mexico is IVA,
 * every other tax gets Odoo's False (null here). The compute is stored but
 * readonly=False, so it is a default the user may override.
 * Source: account_tax.py:32-34.
 */
export function mxSatTaxType(countryCode: string | null | undefined): 'iva' | null {
  return isMexicoCountryCode(countryCode) ? 'iva' : null;
}
