// Pure ZATCA identification helpers.
// Source: odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   _get_partner_party_identification_number :148-161
//   (the scheme choice is in _get_party_node :82-125)
// and odoo-old/addons/l10n_sa_edi/models/res_company.py
//   _l10n_sa_check_organization_unit :69-78
// The TIN helper itself lives in l10n_sa/models/res_partner.py:63-66.

import { normalizeIdentifier } from '@odoo/addon-account-edi-ubl-cii';

import type { PartnerRef } from './refs';

/** Length of a Saudi TIN, the first 10 digits of the VAT number. */
export const TIN_LENGTH = 10;

/** ZATCA identification scheme used for non-Saudi partners (BR-KSA-46). */
export const FOREIGN_IDENTIFICATION_SCHEME = 'OTH';

/**
 * _l10n_sa_get_tin_from_vat (l10n_sa/models/res_partner.py:63-66): the Saudi
 * TIN is the first 10 digits of the normalized VAT number, null when void.
 */
export function tinFromVat(vat: string | null | undefined): string | null {
  const normalizedVat = normalizeIdentifier(vat);
  return normalizedVat ? normalizedVat.slice(0, TIN_LENGTH) : null;
}

/**
 * _get_partner_party_identification_number (zatca_ubl_mixin.py:148-161): a
 * foreign partner is identified by its VAT with non-alphanumerics removed
 * (falling back to the additional number), a Saudi partner with a TIN scheme
 * by the TIN derived from VAT, everyone else by the additional number.
 */
export function partyIdentificationNumber(partner: PartnerRef): string | null {
  let identificationNumber = partner.l10nSaEdiAdditionalIdentificationNumber ?? null;
  const vat = (partner.vat ?? '').replace(/[^a-zA-Z0-9]/g, '');
  if (partner.countryCode !== 'SA') {
    identificationNumber = vat || identificationNumber;
  } else if (partner.l10nSaEdiAdditionalIdentificationScheme === 'TIN') {
    identificationNumber = tinFromVat(vat);
  }
  return identificationNumber;
}

export interface PartyIdentification {
  /** `schemeID` attribute; null when the partner has no scheme. */
  readonly schemeId: string | null;
  readonly number: string;
}

/**
 * _get_party_node (zatca_ubl_mixin.py:97-105): a `cac:PartyIdentification`
 * node is emitted only when an identification number exists; its scheme is
 * OTH for foreign partners and the partner's own scheme otherwise.
 */
export function partyIdentification(partner: PartnerRef): PartyIdentification | null {
  const number = partyIdentificationNumber(partner);
  if (!number) {
    return null;
  }
  const schemeId =
    partner.countryCode !== 'SA'
      ? FOREIGN_IDENTIFICATION_SCHEME
      : (partner.l10nSaEdiAdditionalIdentificationScheme ?? null);
  return { schemeId, number };
}

export interface AdditionalIdentification {
  readonly scheme: string | null;
  readonly number: string | null;
}

/**
 * _compute_l10n_sa_edi_additional_identification_fields
 * (res_partner.py:34-44): the first `SA_` identifier provides the scheme
 * (without the prefix) and the number; no Saudi identifier means both null.
 */
export function additionalIdentificationFromIdentifiers(
  identifiers: Readonly<Record<string, string>> | null | undefined,
): AdditionalIdentification {
  for (const [identifierType, identifierValue] of Object.entries(identifiers ?? {})) {
    if (identifierType.startsWith('SA_')) {
      return { scheme: identifierType.slice('SA_'.length), number: identifierValue };
    }
  }
  return { scheme: null, number: null };
}

export interface AdditionalIdentifierWrite {
  readonly key: string;
  /** Odoo writes False for an empty number. */
  readonly value: string | false;
}

/**
 * _inverse_l10n_sa_edi_additional_identification_fields (res_partner.py:46-52):
 * a scheme writes `SA_<scheme>` with the number (False when empty); no
 * scheme writes nothing.
 */
export function additionalIdentifierWrite(
  scheme: string | null | undefined,
  number: string | null | undefined,
): AdditionalIdentifierWrite | null {
  if (!scheme) {
    return null;
  }
  return { key: `SA_${scheme}`, value: number || false };
}

/**
 * has_vat (odoo/addons/base/models/res_partner.py:942-945): a VAT that is set
 * and not one of '/', 'na' or 'NA'. Note that 'N/A' still counts, unlike
 * normalize_identifier.
 */
export function hasVat(vat: string | null | undefined): boolean {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/**
 * _l10n_sa_check_organization_unit (res_company.py:69-78): the company VAT is
 * exactly 15 characters, starts and ends with 3 (BR-KSA-39/BR-KSA-40).
 */
export function checkOrganizationUnit(vat: string | null | undefined): boolean {
  const value = vat ?? '';
  return hasVat(value) && value.length === 15 && /^3\d{13}3$/.test(value);
}

/**
 * _clean_additional_identifiers (l10n_sa/models/res_partner.py:94-107): at
 * most one Saudi identifier may be set.
 */
export function singleSaIdentifierError(
  identifiers: Readonly<Record<string, string>> | null | undefined,
): string | null {
  const saKeys = Object.keys(identifiers ?? {}).filter(
    (key) => key === 'SA' || key.startsWith('SA_'),
  );
  return saKeys.length > 1 ? 'Only one Saudi Arabia identifier can be set at a time.' : null;
}

/** The 4-digit shape enforced by the building-number and plot SQL constraints (res_partner.py:23-31). */
export function isFourDigitNumber(value: string | null | undefined): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  return /^\d{4}$/.test(value);
}
