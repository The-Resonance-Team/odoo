/**
 * The French fiscal identifiers that Guadeloupe inherits through
 * l10n_fr_account.
 *
 * l10n_gp has no identifier code of its own; these are the l10n_fr helpers
 * that read a partner or company VAT.
 */

/**
 * `_compute_has_vat` (odoo/addons/base/models/res_partner.py:942-945): a VAT is
 * present when it is truthy and not one of the placeholder values. Odoo stores
 * the truthiness of that expression in a Boolean field.
 */
export function computeHasVat(vat: string | null | undefined): boolean {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/** `VAT_SIREN_RE` (l10n_fr/models/res_partner.py:6). */
export const VAT_SIREN_RE = /^FR[A-Z0-9]{2}([0-9]{9})$/i;

/**
 * `_l10n_fr_get_siren_from_vat` (l10n_fr/models/res_partner.py:19-23): remove
 * spaces and extract the nine digits after FR and the two VAT key characters;
 * null when the VAT does not fully match. Odoo returns False, a falsy value.
 *
 * The regex is anchored but the final guard keeps Python's `fullmatch`
 * semantics: JavaScript `$` also matches before a trailing newline.
 */
export function sirenFromVat(vat: string | null | undefined): string | null {
  const value = (vat ?? '').replaceAll(' ', '');
  const match = VAT_SIREN_RE.exec(value);
  return match && match[0] === value ? match[1] : null;
}
