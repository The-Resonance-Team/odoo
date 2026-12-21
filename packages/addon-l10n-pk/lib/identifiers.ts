import { PK_COUNTRY_CODE } from './country';
import { PkError } from './errors';

/**
 * Business Identification (the VAT field) of a Pakistani partner.
 *
 * odoo/addons/base/models/res_partner.py:55 defines
 * `PK_VAT = re.compile(r'[a-zA-Z\d]{7,8}|\d{13}')` and :2186-2190
 * `check_vat_pk` strips '-' and ' ' before a fullmatch: an NTN of 7 or 8
 * alphanumeric characters or a 13-digit CNIC. l10n_pk only relabels the
 * field (data/res_country_data.xml:4-6); the validator itself is base
 * behavior exercised by tests/test_l10n_pk_identifiers.py:15-26.
 */
export const PK_VAT_RE = /^(?:[a-zA-Z\d]{7,8}|\d{13})$/;

/**
 * `check_vat_pk` (odoo/addons/base/models/res_partner.py:2186-2190).
 *
 * Returns a boolean instead of Odoo's `vat and bool(...)`: an empty value is
 * rejected, a value is accepted when, after removing every '-' and ' ', it is
 * an NTN (7-8 alphanumerics) or a CNIC (13 digits). Odoo returns the empty
 * string for an empty VAT; callers here get false.
 */
export function checkPkVat(vat: string): boolean {
  return vat !== '' && PK_VAT_RE.test(vat.replaceAll('-', '').replaceAll(' ', ''));
}

/** Consumer Identification (CNIC): 13 digits (odoo/tools/partner_identifier_validation.py:19). */
export const PK_CN_RE = /^\d{13}$/;

/**
 * Normalize and validate a Consumer Identification (CNIC).
 *
 * `pk_cn_validate` (odoo/tools/partner_identifier_validation.py:83-88)
 * removes '-' and ' ', requires 13 digits and returns the value formatted
 * `12345-1234567-8`. Odoo raises InvalidFormat on a bad value; the port
 * throws a `PkError` with code 'invalid_format'.
 */
export function validatePkConsumerId(value: string): string {
  const compact = value.replaceAll('-', '').replaceAll(' ', '');
  if (!PK_CN_RE.test(compact)) {
    throw new PkError(
      'invalid_format',
      `invalid_format: Consumer Identification must be a 13-digit CNIC, got ${JSON.stringify(value)}`,
    );
  }
  return `${compact.slice(0, 5)}-${compact.slice(5, 12)}-${compact.slice(12)}`;
}

/** One additional-identifier metadata record (camelCase of Odoo's dict keys). */
export interface PkAdditionalIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  readonly category: string;
  readonly countries: readonly string[];
}

/**
 * `PK_CN` metadata (odoo/tools/partner_identifiers.py:872-879).
 *
 * Odoo sets no `display_optional` key, so the record has no `displayOptional`
 * field either (the l10n_pk test reads it as falsy, test :32).
 */
export const PK_CONSUMER_IDENTIFICATION: PkAdditionalIdentifierMetadata = {
  label: 'Consumer Identification',
  help: 'Pakistani Computerized National Identity Card number (CNIC), 13 digits.',
  placeholder: '12345-1234567-8',
  category: 'CN',
  countries: [PK_COUNTRY_CODE],
};

/**
 * The additional identifiers offered for a partner's country.
 *
 * Mirrors `available_additional_identifiers_metadata` filtering TIN_METADATA
 * by `countries`: PK_CN is offered for PK only
 * (tests/test_l10n_pk_identifiers.py:30-31, 39-43). Other countries'
 * identifiers belong to their own addons and are not carried here.
 */
export function pkAdditionalIdentifiersMetadata(
  countryCode: string | null | undefined,
): Readonly<Record<string, PkAdditionalIdentifierMetadata>> {
  return countryCode === PK_COUNTRY_CODE ? { PK_CN: PK_CONSUMER_IDENTIFICATION } : {};
}
