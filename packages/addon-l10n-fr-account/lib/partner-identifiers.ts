import { compactIdentifier, isValidSiren, isValidSiret, sirenFromVat, siretToSiren } from './siren';

/**
 * Partner identifier behavior of l10n_fr_account, following Odoo 20.
 *
 * Sources: odoo-old/addons/l10n_fr_account/models/res_partner.py:7-55,
 * odoo-old/odoo/addons/base/models/res_partner.py:1700-1745
 * (_get_additional_identifier, _set_additional_identifier, _get_all_identifiers),
 * odoo-old/odoo/tools/partner_identifiers.py:1018-1046 (deduced identifiers),
 * odoo-old/addons/l10n_fr/models/res_partner.py:19-23 (SIREN from VAT) and
 * odoo-old/addons/account_edi_ubl_cii/models/res_partner.py:226-255 (routing
 * preference).
 */

/** A partner's `additional_identifiers` JSON, keyed by identifier type. */
export type AdditionalIdentifiers = Readonly<Record<string, string>>;

/** Odoo's `AdditionalIdentifiersValidationError` equivalent. */
export class FrIdentifierError extends Error {
  constructor(
    readonly code: 'invalid_identifier',
    message: string,
  ) {
    super(message);
    this.name = 'FrIdentifierError';
  }
}

/**
 * `is_identifier_void` (odoo/tools/partner_identifiers.py:1067-1071): empty
 * values and the placeholders that mean "no value".
 */
export function isIdentifierVoid(identifier: string | null | undefined): boolean {
  if (!identifier) return true;
  return ['/', 'na', 'NA', 'N/A', 'not applicable'].includes(identifier);
}

/**
 * `res.partner._get_identifier_fields`
 * (l10n_fr_account/models/res_partner.py:39-44): the base list (['vat']) plus
 * FR_SIRET and FR_SIREN, SIRET first because it is more precise.
 */
export function identifierFields(base: readonly string[] = ['vat']): string[] {
  return [...base, 'FR_SIRET', 'FR_SIREN'];
}

/**
 * `_compute_l10n_fr_siret` (l10n_fr_account/models/res_partner.py:10-13):
 * the FR_SIRET entry of additional_identifiers, or null.
 */
export function computeL10nFrSiret(
  additionalIdentifiers: AdditionalIdentifiers | null | undefined,
): string | null {
  return (additionalIdentifiers ?? {})['FR_SIRET'] ?? null;
}

/**
 * `_compute_l10n_fr_siren` (l10n_fr_account/models/res_partner.py:19-23):
 * `_get_all_identifiers(enrich=True).get('FR_SIREN')`, so a SIRET yields its
 * SIREN when no SIREN is stored. Returns null when absent.
 */
export function computeL10nFrSiren(input: {
  readonly additionalIdentifiers?: AdditionalIdentifiers | null;
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  readonly vatKey?: string | null;
}): string | null {
  return getAllIdentifiers(input, true)['FR_SIREN'] ?? null;
}

/**
 * `res.partner._get_all_identifiers(enrich)`
 * (odoo/addons/base/models/res_partner.py:1725-1740): VAT under the country's
 * TIN key, merged with additional identifiers (additional wins on the same
 * key), optionally enriched with identifiers deduced from the stored ones.
 *
 * `vatKey` is the TIN key of the country; Odoo's metadata maps France to
 * FR_VAT (partner_identifiers.py:196-201). It defaults to TIN, like Odoo when
 * the country has no TIN metadata. Only the French deduced pair
 * (FR_SIRET => FR_SIREN) is ported.
 */
export function getAllIdentifiers(
  input: {
    readonly additionalIdentifiers?: AdditionalIdentifiers | null;
    readonly vat?: string | null;
    readonly countryCode?: string | null;
    readonly vatKey?: string | null;
  },
  enrich = false,
): Record<string, string> {
  const additional = { ...(input.additionalIdentifiers ?? {}) };
  let identifiers: Record<string, string> = additional;
  if (!isIdentifierVoid(input.vat)) {
    identifiers = { [input.vatKey ?? 'TIN']: input.vat!, ...additional };
  }
  if (!enrich) return identifiers;
  const enriched: Record<string, string> = {};
  for (const [key, value] of Object.entries(identifiers)) {
    Object.assign(enriched, deduceIdentifiers(key, value));
  }
  return { ...enriched, ...identifiers };
}

/**
 * `get_deduced_identifiers` (odoo/tools/partner_identifiers.py:1018-1045),
 * French entries only: a SIRET deduces its SIREN
 * (partner_identifiers.py:1031-1032).
 */
export function deduceIdentifiers(key: string, value: string): Record<string, string> {
  if (key === 'FR_SIRET') return { FR_SIREN: siretToSiren(value) };
  return {};
}

/**
 * Odoo's `_validate_identifier` normalization for the two French identifiers
 * (odoo/addons/base/models/res_partner.py:1586-1626): strip, reject void
 * placeholders, then run the stdnum validator, which returns the compacted
 * number. An invalid value raises, as Odoo's validation='error' does.
 */
export function normalizeIdentifier(key: string, value: string): string | null {
  const normalized = isIdentifierVoid(value) ? null : value.trim();
  if (!normalized) return null;
  if (key === 'FR_SIRET') {
    if (!isValidSiret(normalized)) {
      throw new FrIdentifierError('invalid_identifier', `invalid FR_SIRET: ${value}`);
    }
    return compactIdentifier(normalized);
  }
  if (key === 'FR_SIREN') {
    if (!isValidSiren(normalized)) {
      throw new FrIdentifierError('invalid_identifier', `invalid FR_SIREN: ${value}`);
    }
    return compactIdentifier(normalized);
  }
  return normalized;
}

/**
 * `res.partner._set_additional_identifier`
 * (odoo/addons/base/models/res_partner.py:1707-1723): an empty value removes
 * the key; a value is normalized, stored and its deduced identifiers are
 * merged (deduced values win). Returns a new record; the input is unchanged.
 */
export function setAdditionalIdentifier(
  additionalIdentifiers: AdditionalIdentifiers | null | undefined,
  key: string,
  value: string | null | undefined,
): Record<string, string> {
  const identifiers: Record<string, string> = { ...(additionalIdentifiers ?? {}) };
  if (!key) return identifiers;
  if (!value) {
    delete identifiers[key];
    return identifiers;
  }
  const normalized = normalizeIdentifier(key, value);
  if (!normalized) {
    delete identifiers[key];
    return identifiers;
  }
  identifiers[key] = normalized;
  return { ...identifiers, ...deduceIdentifiers(key, normalized) };
}

/**
 * The FR extension of `_compute_same_vat_partner_id`
 * (l10n_fr_account/models/res_partner.py:29-37): a French partner keeps its
 * same-VAT partner unless both have a SIRET and the two differ, in which case
 * the field is cleared. Returns the resulting same-VAT partner id.
 */
export function sameVatPartnerAfterSiretCheck<T>(input: {
  readonly isFrench: boolean;
  readonly sameVatPartnerId: T | null | undefined;
  readonly siret: string | null | undefined;
  readonly sameVatPartnerSiret: string | null | undefined;
}): T | null {
  const same = input.sameVatPartnerId ?? null;
  if (!input.isFrench || same === null) return same;
  if (input.siret && input.sameVatPartnerSiret && input.siret !== input.sameVatPartnerSiret) {
    return null;
  }
  return same;
}

/**
 * `_get_preferred_routing_identifier_vals`
 * (l10n_fr_account/models/res_partner.py:46-55): when the commercial partner
 * is French and the preferred identifier is the French VAT, a valid SIREN in
 * that VAT replaces it with the FR_CTC electronic address (scheme 0225).
 * Otherwise the preferred identifier is returned unchanged.
 */
export function preferredRoutingIdentifier<T extends { readonly key?: string | null }>(input: {
  readonly countryCode: string | null | undefined;
  readonly identifierVals: T;
  readonly vat: string | null | undefined;
}): T | { scheme: '0225'; value: string; key: 'FR_CTC' } {
  const siren = sirenFromVat(input.vat);
  if (input.countryCode === 'FR' && input.identifierVals.key === 'FR_VAT' && siren) {
    return { scheme: '0225', value: siren, key: 'FR_CTC' };
  }
  return input.identifierVals;
}
