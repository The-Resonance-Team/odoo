/**
 * French fiscal identifiers that the Réunion localization inherits.
 *
 * Source: `l10n_fr/models/res_partner.py:6,19-23` and
 * `l10n_fr_account/models/res_partner.py:39-54` (Odoo 20). Réunion companies
 * are French companies, so the French VAT/SIREN/SIRET handling applies.
 */

/**
 * `VAT_SIREN_RE` (l10n_fr/models/res_partner.py:6): `FR`, two alphanumeric
 * characters, then a nine-digit SIREN, case-insensitive. Anchored to reproduce
 * Python's `fullmatch` (the source pattern has no anchors).
 */
export const VAT_SIREN_RE = /^FR[A-Z0-9]{2}([0-9]{9})$/i;

/**
 * `_l10n_fr_get_siren_from_vat` (l10n_fr/models/res_partner.py:19-23):
 * remove ASCII spaces, full-match the VAT pattern and return the SIREN, or
 * null when the VAT number does not match. Odoo returns `False` on no match.
 */
export function sirenFromVat(vat: string | null | undefined): string | null {
  const compact = (vat ?? '').replaceAll(' ', '');
  return VAT_SIREN_RE.exec(compact)?.[1] ?? null;
}

/**
 * `_get_identifier_fields` (l10n_fr_account/models/res_partner.py:39-44):
 * `FR_SIRET` then `FR_SIREN` are appended after the base fields because the
 * SIRET is more precise.
 */
export function extendIdentifierFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'FR_SIRET', 'FR_SIREN'];
}

/** A routing identifier: ISO scheme, value and the identifier key it came from. */
export interface RoutingIdentifier {
  readonly scheme: string;
  readonly value: string;
  readonly key: string;
}

/**
 * `_get_preferred_routing_identifier_vals`
 * (l10n_fr_account/models/res_partner.py:46-54): when the commercial partner's
 * country is exactly `FR` and the preferred identifier is the French VAT
 * number, route with its SIREN under scheme `0225` (`FR_CTC`); otherwise keep
 * the identifier unchanged. Réunion's `RE` is deliberately not `FR` here, so a
 * Réunion partner keeps the super() identifier.
 */
export function preferredRoutingIdentifier(args: {
  readonly countryCode: string | null | undefined;
  readonly identifier: RoutingIdentifier;
  readonly vat: string | null | undefined;
}): RoutingIdentifier {
  if (args.countryCode !== 'FR' || args.identifier.key !== 'FR_VAT') return args.identifier;
  const siren = sirenFromVat(args.vat);
  return siren ? { scheme: '0225', value: siren, key: 'FR_CTC' } : args.identifier;
}
