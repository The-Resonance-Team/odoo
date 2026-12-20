/**
 * French partner identifiers: SIREN/SIRET/TVA extraction, deduction and routing.
 *
 * Ported from:
 * - addons/l10n_fr/models/res_partner.py:6-23 (VAT_SIREN_RE and `_l10n_fr_get_siren_from_vat`)
 * - addons/l10n_fr_account/models/res_partner.py:7-54 (SIRET/SIREN computes,
 *   same-VAT check, identifier fields and routing identifier)
 * - odoo/addons/base/models/res_partner.py:1700-1740 (`_get_additional_identifier`,
 *   `_get_all_identifiers(enrich=True)`) and
 *   odoo/tools/partner_identifiers.py:1018-1033 (`get_deduced_identifiers`)
 *
 * Recordsets, JSON writes, inverses and the ORM's validation raises are not
 * modelled: the functions take and return plain values.
 */

/** `VAT_SIREN_RE` (l10n_fr/models/res_partner.py:6). */
export const VAT_SIREN_RE = /FR[A-Z0-9]{2}([0-9]{9})/i;

/**
 * `_l10n_fr_get_siren_from_vat` (l10n_fr/models/res_partner.py:19-23): only
 * spaces are removed before the case-insensitive full match, and the SIREN is
 * returned without validating its checksum.
 */
export function sirenFromVat(vat: string | null | undefined): string | null {
  const value = (vat ?? '').replace(/ /g, '');
  const match = VAT_SIREN_RE.exec(value);
  return match && match[0] === value ? (match[1] ?? null) : null;
}

/** Base `_get_identifier_fields` (base/models/res_partner.py:1905-1907). */
export const BASE_IDENTIFIER_FIELDS = ['vat'] as const;

/**
 * `_get_identifier_fields` extension (l10n_fr_account/models/res_partner.py:39-44):
 * SIRET has priority over SIREN because it is more precise.
 */
export function frIdentifierFields(base: readonly string[] = BASE_IDENTIFIER_FIELDS): string[] {
  return [...base, 'FR_SIRET', 'FR_SIREN'];
}

/** `_get_additional_identifier('FR_SIRET')` (l10n_fr_account/models/res_partner.py:10-13). */
export function siretFromIdentifiers(
  identifiers: Readonly<Record<string, string>> | null | undefined,
): string | null {
  return identifiers?.['FR_SIRET'] ?? null;
}

/**
 * The FR_SIREN compute (l10n_fr_account/models/res_partner.py:19-23) through
 * `_get_all_identifiers(enrich=True)`: stored identifiers win over deduced ones,
 * and a stored SIRET deduces its first nine digits as SIREN
 * (odoo/tools/partner_identifiers.py:1031-1032, `fr_siret.to_siren`).
 */
export function sirenFromIdentifiers(
  identifiers: Readonly<Record<string, string>> | null | undefined,
): string | null {
  const stored = identifiers ?? {};
  const deduced: Record<string, string> = {};
  const siret = stored['FR_SIRET'];
  if (siret) deduced['FR_SIREN'] = siret.replace(/[^0-9]/g, '').slice(0, 9);
  return { ...deduced, ...stored }['FR_SIREN'] ?? null;
}

export interface FrSameVatPartnerInput {
  /** `partner.l10n_fr_is_french`. */
  readonly isFrench: boolean;
  /** Whether the base compute found a partner with the same VAT. */
  readonly sameVatPartnerFound: boolean;
  /** `partner.l10n_fr_siret`. */
  readonly siret: string | null | undefined;
  /** `partner.same_vat_partner_id.l10n_fr_siret`. */
  readonly sameVatPartnerSiret: string | null | undefined;
}

/**
 * `_compute_same_vat_partner_id` extension (l10n_fr_account/models/res_partner.py:29-37):
 * returns true when Odoo clears `same_vat_partner_id`, i.e. for a French partner
 * with a same-VAT partner when both SIRETs are set and differ.
 */
export function clearsSameVatPartner(input: FrSameVatPartnerInput): boolean {
  if (!input.isFrench || !input.sameVatPartnerFound) return false;
  return Boolean(
    input.siret && input.sameVatPartnerSiret && input.siret !== input.sameVatPartnerSiret,
  );
}

/** The routing identifier Odoo's EDI machinery prefers. */
export interface FrRoutingIdentifier {
  readonly key: string;
  readonly scheme: string;
  readonly value: string;
}

export interface FrReportFooterInput {
  /** `company.country_code`. */
  readonly countryCode: string | null | undefined;
  /** `company.partner_id._get_additional_identifier('FR_SIRET')`. */
  readonly siret: string | null | undefined;
}

/**
 * `base.document.layout._default_report_footer` extension
 * (l10n_fr_account/models/base_document_layout.py:8-14): a French company with
 * a SIRET appends `<br/>SIRET: <siret>` to the base footer. The base footer
 * itself is not modelled; null means "keep it unchanged".
 */
export function reportFooterSiretSuffix(input: FrReportFooterInput): string | null {
  if (input.countryCode !== 'FR' || !input.siret) return null;
  return `<br/>SIRET: ${input.siret}`;
}

export interface FrPreferredRoutingInput {
  /** `commercial_partner_id.country_code`. */
  readonly countryCode: string | null | undefined;
  /** The identifier chosen by the base/localization chain, or null. */
  readonly current: FrRoutingIdentifier | null;
  /** `commercial_partner_id.vat`. */
  readonly vat: string | null | undefined;
}

/**
 * `_get_preferred_routing_identifier_vals` extension
 * (l10n_fr_account/models/res_partner.py:46-54): a French partner whose
 * preferred identifier is the VAT gets the FRCTC electronic address (scheme
 * 0225) carrying the SIREN from the VAT instead.
 */
export function preferredRoutingIdentifier(
  input: FrPreferredRoutingInput,
): FrRoutingIdentifier | null {
  if (input.countryCode === 'FR' && input.current?.key === 'FR_VAT') {
    const siren = sirenFromVat(input.vat);
    if (siren) return { scheme: '0225', value: siren, key: 'FR_CTC' };
  }
  return input.current;
}
