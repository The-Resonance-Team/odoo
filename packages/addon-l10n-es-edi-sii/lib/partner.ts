/**
 * Spanish partner identification used by SII.
 *
 * Port of l10n_es/models/res_partner.py:18-103 (the pure helpers; the
 * `additional_identifiers` storage is read through plain fields here).
 */

import type { SiiPartner } from './types';

/**
 * `base.europe` country codes (odoo/addons/base/data/res_country_data.xml:1714-1724),
 * the group `_l10n_es_edi_get_partner_info` tests against.
 */
export const EUROPE_COUNTRY_CODES: readonly string[] = [
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
];

/** Odoo `has_vat`: the caller's value, else whether a VAT number is present. */
export function partnerHasVat(partner: SiiPartner): boolean {
  return partner.hasVat ?? Boolean(partner.vat);
}

/** `_l10n_es_is_foreign` (l10n_es/models/res_partner.py:72-74). */
export function isForeignPartner(partner: SiiPartner): boolean {
  const country = partner.countryCode;
  const notSpanishCountry = country != null && country !== 'ES';
  const vat = (partner.vat ?? '').toUpperCase();
  return notSpanishCountry || vat.startsWith('ESN') || vat.startsWith('N');
}

/** `_l10n_es_has_identification` (l10n_es/models/res_partner.py:76-83). */
export function hasSpanishIdentification(partner: SiiPartner): boolean {
  return Boolean(
    partnerHasVat(partner) ||
    partner.passport ||
    partner.foreignId ||
    partner.resCert ||
    partner.otherId,
  );
}

/**
 * `_l10n_es_get_additional_identifier_type` (l10n_es/models/res_partner.py:95-106):
 * `[IDType, ID]` for a partner without a Spanish/intra-EU NIF, in the priority
 * order shared with TicketBAI's `alt_id`.
 */
export function additionalIdentifierType(partner: SiiPartner): [string, string] {
  if (partner.passport) return ['03', partner.passport];
  if (partner.foreignId || partner.vat) return ['04', partner.vat || partner.foreignId || ''];
  if (partner.resCert) return ['05', partner.resCert];
  if (partner.otherId) return ['06', partner.otherId];
  return ['06', 'NO_DISPONIBLE'];
}

/** Strips a leading `ES` from a VAT number, like `vat.removeprefix('ES')`. */
export function stripSpanishVat(vat: string | null | undefined): string | null {
  if (vat == null) return null;
  return vat.startsWith('ES') ? vat.slice(2) : vat;
}

/** An `IDOtro` node; the key order follows Odoo's insertion order. */
export interface SiiIdOtro {
  CodigoPais?: string;
  IDType?: string;
  ID?: string;
}

/** `IDEmisorFactura`/`Contraparte` identification. */
export interface SiiPartnerInfo {
  NIF?: string;
  IDOtro?: SiiIdOtro;
}

export interface PartnerInfoOptions {
  /** `env.context.get('error_1117')`: adds the `07` ID to a Spanish NIF. */
  readonly error1117?: boolean;
  /** Overrides the `base.europe` country codes. */
  readonly europeanCountryCodes?: readonly string[];
}

/**
 * `_l10n_es_edi_get_partner_info` (l10n_es/models/res_partner.py:108-143),
 * used by SII and Veri*factu: `{NIF}` for a Spanish VAT partner, `{IDOtro/02}`
 * for a European VAT partner, else the additional-identifier fallback.
 */
export function partnerInfo(partner: SiiPartner, options: PartnerInfoOptions = {}): SiiPartnerInfo {
  const european = options.europeanCountryCodes ?? EUROPE_COUNTRY_CODES;
  const hasVat = partnerHasVat(partner);
  const idOtroId = (hasVat && partner.vat) || 'NO_DISPONIBLE';
  const info: SiiPartnerInfo = {};

  if ((!partner.countryCode || partner.countryCode === 'ES') && hasVat) {
    info.NIF = stripSpanishVat(partner.vat) ?? '';
    if (options.error1117) info.IDOtro = { IDType: '07', ID: idOtroId };
  } else if (partner.countryCode && european.includes(partner.countryCode) && hasVat) {
    info.IDOtro = { IDType: '02', ID: idOtroId };
  } else {
    const idOtro: SiiIdOtro = {};
    if (partner.countryCode) idOtro.CodigoPais = partner.countryCode;
    const [idType, id] = additionalIdentifierType(partner);
    idOtro.IDType = idType;
    idOtro.ID = id;
    info.IDOtro = idOtro;
  }

  return info;
}
