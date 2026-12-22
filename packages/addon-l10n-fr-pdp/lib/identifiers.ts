// Pure identifier helpers of Odoo 20 l10n_fr_pdp: SIREN extraction from a VAT
// number, the company PDP identifier, the Flow 10 party identifier and the
// routing-identifier suggestion.
// Source: odoo-old/addons/l10n_fr_pdp/models/res_partner.py:17,97-109,125-148,266-290
//         odoo-old/addons/l10n_fr_pdp/models/res_company.py:12,109-128,189-192
//         odoo-old/addons/l10n_fr/models/res_partner.py:6,19-23

import { getSpecificIdentifierScheme, isFranceTerritory } from './territories';

/**
 * l10n_fr VAT pattern; the first group is the SIREN (l10n_fr res_partner.py:6).
 * Odoo uses re.fullmatch, so the $ anchor makes JS exec equivalent.
 */
export const VAT_SIREN_RE = /^FR[A-Z0-9]{2}([0-9]{9})$/i;

/**
 * _l10n_fr_pdp_get_siren_from_vat (account_edi_common.py:17-21) and
 * _l10n_fr_get_siren_from_vat (l10n_fr res_partner.py:19-23): spaces are
 * removed, then the VAT must fully match the French pattern.
 */
export function getSirenFromVat(vat: string | null | undefined): string | null {
  const match = VAT_SIREN_RE.exec((vat ?? '').replaceAll(' ', ''));
  return match ? match[1] : null;
}

/** PDP identifier pattern (res_company.py:12). */
export const PDP_IDENTIFIER_RE = /^([0-9]{9})(_[0-9]{14})?(_.+)?$/;

export interface PdpIdentifierParts {
  readonly siren: string;
  readonly siret: string | null;
  readonly suffix: string | null;
}

/**
 * _inverse_pdp_identifier's parse (res_company.py:114-128): SIREN, optional
 * SIRET and optional routing suffix. Odoo uses re.match; the pattern is
 * anchored on both sides.
 */
export function parsePdpIdentifier(value: string | null | undefined): PdpIdentifierParts | null {
  const match = PDP_IDENTIFIER_RE.exec(value ?? '');
  if (!match) {
    return null;
  }
  return {
    siren: match[1],
    siret: match[2] ? match[2].slice(1) : null,
    suffix: match[3] ? match[3].slice(1) : null,
  };
}

/** _check_pdp_identifier (res_company.py:189-192). */
export function isValidPdpIdentifier(value: string | null | undefined): boolean {
  return Boolean(value) && PDP_IDENTIFIER_RE.test(value as string);
}

export interface PdpIdentifierWritePlan {
  readonly siren: string;
  readonly siret: string | null;
  readonly registry: string;
  readonly registryScheme: 'FR_SIRET' | 'FR_SIREN';
  readonly routingIdentifier: string;
}

/**
 * _inverse_pdp_identifier's write plan (res_company.py:114-128): the registry
 * identifier is written first, then the 0225 routing identifier. Odoo raises
 * a UserError when the identifier does not match; null is the same decision.
 */
export function getPdpIdentifierWritePlan(
  value: string | null | undefined,
): PdpIdentifierWritePlan | null {
  if (!value) {
    return null;
  }
  const parts = parsePdpIdentifier(value);
  if (!parts) {
    return null;
  }
  const registry = parts.siret || parts.siren;
  return {
    siren: parts.siren,
    siret: parts.siret,
    registry,
    registryScheme: registry.length === 14 ? 'FR_SIRET' : 'FR_SIREN',
    routingIdentifier: `0225:${value}`,
  };
}

/** Endpoint pattern accepted by the annuaire lookup (res_partner.py:17,266-272). */
export const SIREN_SIRET_RE = /^(?:[0-9]{9}|[0-9]{14})(?:_.*)?$/;

/** action_pdp_annuaire_lookup's endpoint check (res_partner.py:266-272). */
export function isValidAnnuaireEndpoint(endpoint: string | null | undefined): boolean {
  return SIREN_SIRET_RE.test(endpoint ?? '');
}

/** _compute_pdp_identifier (res_company.py:109-113). */
export function computePdpIdentifier(
  routingScheme: string | null | undefined,
  routingEndpoint: string | null | undefined,
): string | null {
  return routingScheme === '0225' ? (routingEndpoint ?? null) : null;
}

export interface Flow10IdentifierInput {
  readonly countryCode: string | null | undefined;
  readonly ref: string | null | undefined;
  readonly siren: string | null | undefined;
  readonly vat: string | null | undefined;
  readonly name: string | null | undefined;
  /** Country codes of base.europe (the caller resolves the company relation). */
  readonly europeCountryCodes: ReadonlySet<string>;
}

export interface Flow10Identifier {
  readonly scheme: string | null;
  readonly identifier: string | null;
}

// Python slicing counts code points.
function sliceCodePoints(value: string, length: number): string {
  return [...value].slice(0, length).join('');
}

/**
 * _l10n_fr_pdp_get_flow_10_identifier (res_partner.py:125-148): the scheme and
 * identifier used for a Flow 10 party. Specific overseas schemes win when a
 * registration ref exists, then SIREN under 0002, then the VAT under 0223 for
 * French/EU parties, and finally a country-prefixed name under 0227.
 */
export function getFlow10Identifier(input: Flow10IdentifierInput): Flow10Identifier {
  const countryCode = (input.countryCode ?? '').toUpperCase();
  const specificScheme = getSpecificIdentifierScheme(countryCode);
  if (specificScheme && input.ref) {
    return { scheme: specificScheme.qualifier, identifier: input.ref };
  }
  if (input.siren) {
    return { scheme: '0002', identifier: input.siren };
  }
  const partnerVat = input.vat ?? '';
  if (countryCode === 'WF' && input.name) {
    return { scheme: '0227', identifier: countryCode + sliceCodePoints(input.name, 16) };
  }
  if (
    specificScheme ||
    isFranceTerritory(countryCode) ||
    input.europeCountryCodes.has(countryCode)
  ) {
    return partnerVat.length > 1
      ? { scheme: '0223', identifier: partnerVat }
      : { scheme: null, identifier: null };
  }
  if (countryCode && input.name) {
    return { scheme: '0227', identifier: countryCode + sliceCodePoints(input.name, 16) };
  }
  return { scheme: null, identifier: null };
}

export interface PreferredRoutingIdentifierInput {
  readonly forceRecompute: boolean;
  readonly routingScheme: string | null | undefined;
  readonly routingEndpoint: string | null | undefined;
  readonly countryCode: string | null | undefined;
  /** Company PDP proxy type: 'pdp' when the Approved Platform is in use. */
  readonly proxyType: string | null | undefined;
  /** The FR_CTC additional identifier, when the partner has one. */
  readonly ctcValue: string | null | undefined;
  readonly siren: string | null | undefined;
}

export interface RoutingIdentifierSuggestion {
  readonly scheme: string;
  readonly value: string;
  readonly key: string;
}

/**
 * _get_preferred_routing_identifier_vals (res_partner.py:97-109): with the PDP
 * in use and no routing set, a French partner is suggested FR_CTC (or its
 * SIREN) under scheme 0225, or nothing at all. null means Odoo delegates to
 * the account_edi_ubl_cii implementation.
 */
export function getPreferredRoutingIdentifierSuggestion(
  input: PreferredRoutingIdentifierInput,
): RoutingIdentifierSuggestion | Record<string, never> | null {
  if (
    (!input.forceRecompute && input.routingScheme && input.routingEndpoint) ||
    input.countryCode !== 'FR'
  ) {
    return null;
  }
  if (input.proxyType === 'pdp') {
    const value = input.ctcValue || input.siren;
    if (value) {
      return { scheme: '0225', value, key: 'FR_CTC' };
    }
    return {};
  }
  return null;
}
