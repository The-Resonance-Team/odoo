/**
 * Spanish partner identification helpers, ported from Odoo 20's l10n_es
 * res.partner extension. The ORM fields, their computes/inverses and the
 * additional-identifier storage stay in the database layer; this module only
 * decides values from plain partner data.
 */

/**
 * The fields one partner carries for the Spanish identification decisions.
 * Odoo field names: country_id.code, vat, l10n_es_passport,
 * l10n_es_foreign_id, l10n_es_res_cert, l10n_es_other_id.
 */
export interface EsPartnerIdentification {
  readonly countryCode: string | null;
  readonly vat: string | null;
  readonly passport?: string | null;
  readonly foreignId?: string | null;
  readonly resCert?: string | null;
  readonly otherId?: string | null;
}

/** The IDType values of SII's IDOtro / TicketBAI's alt_id, plus NIF. */
export type EsPartnerIdType = '02' | '03' | '04' | '05' | '06' | '07';

/** One selected partner identifier: the AEAT ID type and its value. */
export interface EsPartnerIdentifier {
  readonly idType: EsPartnerIdType;
  readonly id: string;
}

/** The IDOtro node of an AEAT export. */
export interface EsPartnerIdOtro {
  readonly CodigoPais?: string;
  readonly IDType: EsPartnerIdType;
  readonly ID: string;
}

/** The partner export shape shared by SII and Veri*factu. */
export interface EsPartnerInfo {
  readonly NIF?: string;
  readonly IDOtro?: EsPartnerIdOtro;
}

/**
 * European Union member country codes as `base.europe` defines them
 * (base/data/res_country_data.xml: `res.country.group` `europe`, code EU).
 * Brexit is reflected: the United Kingdom is not a member.
 */
export const EU_COUNTRY_CODES: ReadonlySet<string> = new Set([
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
]);

/** A VAT split into its country prefix and its number without that prefix. */
export interface SplitVat {
  readonly countryCode: string;
  readonly number: string;
}

/**
 * `odoo.tools.business_data.split_vat` (odoo/tools/business_data.py:34-73) for
 * the cases l10n_es reaches: the country code comes from the argument or the
 * VAT prefix, and the number is cleaned and stripped of that prefix.
 *
 * Gap: Odoo first normalizes with stdnum's country VAT module. That
 * normalization is not ported; for Spanish VATs the stdnum module only
 * uppercases and strips the ES prefix, which this function does itself.
 */
export function splitVat(vat: string | null | undefined, defaultCountryCode = ''): SplitVat {
  const value = vat ?? '';
  const prefix = value.slice(0, 2);
  let countryCode = defaultCountryCode || (/^\p{L}{1,2}$/u.test(prefix) ? prefix : '');
  countryCode = countryCode.toUpperCase();

  if (!value || value === '/' || value === 'na' || value === 'NA') {
    return { countryCode, number: '' };
  }

  let number = value.replace(/[ .-]/g, '').toUpperCase();
  if (countryCode && number.startsWith(countryCode)) {
    number = number.slice(countryCode.length);
  }
  return { countryCode, number };
}

/** Odoo's `has_vat`: a non-empty vat (res.partner). */
function hasVat(partner: EsPartnerIdentification): boolean {
  return (partner.vat ?? '') !== '';
}

/**
 * `_l10n_es_is_foreign` (l10n_es/models/res_partner.py:71-73): a country other
 * than Spain, or a Spanish record whose VAT starts with N/ESN. A partner with
 * no country is not foreign (Odoo compares against `False`).
 */
export function isForeignPartner(partner: EsPartnerIdentification): boolean {
  const countryCode = partner.countryCode;
  const vat = (partner.vat ?? '').toUpperCase();
  return (
    (countryCode !== null && countryCode !== 'ES') || vat.startsWith('ESN') || vat.startsWith('N')
  );
}

/**
 * `_l10n_es_has_identification` (l10n_es/models/res_partner.py:75-82): any
 * usable tax identifier, the VAT or one of the four alternative documents.
 */
export function hasPartnerIdentification(partner: EsPartnerIdentification): boolean {
  return (
    hasVat(partner) ||
    Boolean(partner.passport) ||
    Boolean(partner.foreignId) ||
    Boolean(partner.resCert) ||
    Boolean(partner.otherId)
  );
}

/**
 * `_l10n_es_freelancer` (l10n_es/models/res_partner.py:84-91): a natural
 * person's DNI (8 digits + letter), NIE (X/Y/Z + 7 digits + letter) or a
 * foreigner document starting with E. Returns true when the Spanish VAT is one
 * of those; Odoo returns the `re.fullmatch` match or False, and every caller
 * only tests truthiness.
 */
export function isFreelancer(partner: EsPartnerIdentification): boolean {
  if (!hasVat(partner)) return false;
  const { number } = splitVat(partner.vat, 'ES');
  return /^(?:\d{8}[TRWAGMYFPDXBNJZSQVHLCKE]|[XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]|E\d{7}[A-J0-9])$/.test(
    number,
  );
}

/**
 * `_l10n_es_get_additional_identifier_type` (l10n_es/models/res_partner.py:93-106):
 * the priority order passport, foreign id or VAT, residence certificate,
 * other document, then the "NO_DISPONIBLE" fallback.
 */
export function additionalIdentifierType(partner: EsPartnerIdentification): EsPartnerIdentifier {
  if (partner.passport) return { idType: '03', id: partner.passport };
  if (partner.foreignId || hasVat(partner)) {
    return { idType: '04', id: partner.vat || (partner.foreignId ?? '') };
  }
  if (partner.resCert) return { idType: '05', id: partner.resCert };
  if (partner.otherId) return { idType: '06', id: partner.otherId };
  return { idType: '06', id: 'NO_DISPONIBLE' };
}

/** Options of `_l10n_es_edi_get_partner_info`; `error1117` is `context`. */
export interface EsPartnerInfoOptions {
  readonly error1117?: boolean;
}

/**
 * `_l10n_es_edi_get_partner_info` (l10n_es/models/res_partner.py:108-135),
 * shared by SII and Veri*factu: a Spanish partner with VAT exports its NIF, an
 * EU partner with VAT exports IDType 02, and every other partner exports
 * IDOtro with its country (when known) and the additional-identifier
 * priority. The `error_1117` context adds a second IDOtro with IDType 07.
 */
export function ediPartnerInfo(
  partner: EsPartnerIdentification,
  options: EsPartnerInfoOptions = {},
): EsPartnerInfo {
  const countryCode = partner.countryCode;
  const inEurope = countryCode !== null && EU_COUNTRY_CODES.has(countryCode);
  const idOtroId = hasVat(partner) ? (partner.vat as string) : 'NO_DISPONIBLE';

  if ((countryCode === null || countryCode === 'ES') && hasVat(partner)) {
    const info: { NIF: string; IDOtro?: EsPartnerIdOtro } = {
      NIF: (partner.vat as string).replace(/^ES/, ''),
    };
    if (options.error1117) {
      info.IDOtro = { IDType: '07', ID: idOtroId };
    }
    return info;
  }

  if (inEurope && hasVat(partner)) {
    return { IDOtro: { IDType: '02', ID: idOtroId } };
  }

  const { idType, id } = additionalIdentifierType(partner);
  const idOtro: EsPartnerIdOtro = countryCode
    ? { CodigoPais: countryCode, IDType: idType, ID: id }
    : { IDType: idType, ID: id };
  return { IDOtro: idOtro };
}

/** Input of the is_company override; `countryCode` is the partner's country. */
export interface EsPartnerCompanyInput {
  readonly vat: string | null;
  readonly countryCode: string | null;
}

/**
 * The Spanish branch of `_compute_is_company` (l10n_es/models/res_partner.py:137-146):
 * for a commercial partner whose VAT (or, without a VAT prefix, country) is
 * Spanish, it is a company unless the VAT is a freelancer DNI/NIE/foreigner
 * document. Returns null when the branch does not apply, so the base compute
 * keeps its value.
 */
export function isCompanyForEsPartner(input: EsPartnerCompanyInput): boolean | null {
  const { countryCode: vatCountryCode } = splitVat(input.vat);
  const applies = vatCountryCode === 'ES' || (vatCountryCode === '' && input.countryCode === 'ES');
  if (!applies) return null;
  return !isFreelancer({ countryCode: input.countryCode, vat: input.vat });
}

/** One additional ES identifier's metadata. */
export interface EsAdditionalIdentifierMetadata {
  readonly sequence: number;
  readonly label: string;
  readonly category: string;
  readonly countries: readonly string[];
}

/**
 * The ES entries of `_get_all_additional_identifiers_metadata`
 * (l10n_es/models/res_partner.py:161-187), in Odoo's key order.
 */
export const ES_ADDITIONAL_IDENTIFIERS: Readonly<
  Record<
    'ES_PASSPORT' | 'ES_FOREIGN_ID' | 'ES_RES_CERT' | 'ES_OTHER_ID',
    EsAdditionalIdentifierMetadata
  >
> = {
  ES_PASSPORT: { sequence: 100, label: 'Passport', category: 'EN', countries: ['ES'] },
  ES_FOREIGN_ID: {
    sequence: 110,
    label: 'Country of residence ID document',
    category: 'EN',
    countries: ['ES'],
  },
  ES_RES_CERT: { sequence: 120, label: 'Residence certificate', category: 'EN', countries: ['ES'] },
  ES_OTHER_ID: {
    sequence: 130,
    label: 'Other supporting document',
    category: 'EN',
    countries: ['ES'],
  },
};

/**
 * `_compute_available_additional_identifiers_metadata`
 * (l10n_es/models/res_partner.py:148-159): the ES metadata is offered only
 * when the current company's country is Spain.
 */
export function esAdditionalIdentifiersForCompany(
  companyCountryCode: string | null,
): Readonly<Record<string, EsAdditionalIdentifierMetadata>> {
  return companyCountryCode === 'ES' ? ES_ADDITIONAL_IDENTIFIERS : {};
}
