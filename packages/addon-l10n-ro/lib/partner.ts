/**
 * The res.partner addition of l10n_ro (addons/l10n_ro/models/res_partner.py:13-20).
 *
 * Odoo inherits res.partner, appends 'nrc' to the commercial fields and
 * declares one Char field. This module exposes the field description and the
 * commercial-field list; the ORM record, the view and the stored column are
 * not modelled.
 */

/** The field name Odoo adds to res.partner. */
export const RO_NRC_FIELD = 'nrc';

/** The Char field declaration: string 'NRC', help 'Registration number at the Registry of Commerce'. */
export interface RoNrcField {
  readonly string: string;
  readonly help: string;
}

export const RO_NRC: RoNrcField = {
  string: 'NRC',
  help: 'Registration number at the Registry of Commerce',
};

/**
 * `_commercial_fields`: the base list plus 'nrc', in that order
 * (res_partner.py:16-18). Odoo appends without deduplicating; neither does this.
 */
export function roCommercialFields(base: readonly string[]): string[] {
  return [...base, RO_NRC_FIELD];
}
