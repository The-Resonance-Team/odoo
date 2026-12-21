// res.partner extensions of l10n_no.
// Source: odoo-old/addons/l10n_no/models/res_partner.py:1-26.
//
// The additional_identifiers JSON is modelled as a plain record; the ORM
// compute/inverse wiring and the company related field
// (models/res_company.py:5-9) are not ported.
import { normalizeOrgNr } from './identifiers';

/** The subset of the additional_identifiers JSON this addon reads and writes. */
export type NorwayAdditionalIdentifiers = Readonly<Record<string, string>>;

/**
 * _compute_l10n_no_bronnoysund_number (res_partner.py:13-16): the displayed
 * value is the NO_EN additional identifier, null when unset.
 */
export function bronnoysundNumber(identifiers: NorwayAdditionalIdentifiers): string | null {
  return identifiers['NO_EN'] ?? null;
}

/**
 * _inverse_l10n_no_bronnoysund_number (res_partner.py:18-21) through
 * _set_additional_identifier (odoo/addons/base/models/res_partner.py:1707-1722):
 * an empty value removes NO_EN, a non-empty one is validated and normalized by
 * stdnum.no.orgnr (the NO_EN validation_function) and stored. Odoo raises a
 * ValidationError on an invalid value; this port throws NorwayIdentifierError
 * and leaves the decision to the caller.
 */
export function setBronnoysundNumber(
  identifiers: NorwayAdditionalIdentifiers,
  value: string | null,
): NorwayAdditionalIdentifiers {
  if (!value) {
    const { NO_EN: _removed, ...rest } = identifiers;
    return rest;
  }
  return { ...identifiers, NO_EN: normalizeOrgNr(value) };
}

/**
 * _deduce_country_code (res_partner.py:22-26): a partner with a NO_EN
 * identifier is Norwegian, otherwise the base deduction result is kept.
 */
export function deduceCountryCode(
  identifiers: NorwayAdditionalIdentifiers,
  fallbackCountryCode: string | null,
): string | null {
  if (identifiers['NO_EN']) return 'NO';
  return fallbackCountryCode;
}
