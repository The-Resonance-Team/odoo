// Pure ports of the snailmail extensions of res.partner.
// Source: odoo-old/addons/snailmail/models/res_partner.py (pinned 67611077d3ee):
// - write address propagation :12-26
// - country_name property     :28-37
// - _get_address_format       :39-50
// The letter search/write, the ORM context and the country lookup stay in the
// caller.

import { SNAILMAIL_COUNTRIES } from './countries';

/** Address fields copied from a partner write to its letters (res_partner.py:14). */
export const SNAILMAIL_LETTER_ADDRESS_FIELDS = [
  'street',
  'street2',
  'city',
  'zip',
  'state_id',
  'country_id',
] as const;

export type SnailmailLetterAddressField = (typeof SNAILMAIL_LETTER_ADDRESS_FIELDS)[number];

/** A field is present only when the partner write carried it. */
export type LetterAddressValues = Partial<
  Record<SnailmailLetterAddressField, string | number | bigint | null>
>;

/**
 * write (res_partner.py:12-20): keeps the address fields present in vals. The
 * caller searches the letters in LETTER_ADDRESS_UPDATE_STATES for these
 * partners and writes the values.
 */
export function extractLetterAddressValues(
  vals: Readonly<Record<string, unknown>>,
): LetterAddressValues {
  const letterAddressValues: LetterAddressValues = {};
  for (const field of SNAILMAIL_LETTER_ADDRESS_FIELDS) {
    if (Object.hasOwn(vals, field)) {
      letterAddressValues[field] = vals[field] as string | number | bigint | null;
    }
  }
  return letterAddressValues;
}

/** The letter states whose stored address follows the partner (res_partner.py:21-22). */
export const LETTER_ADDRESS_UPDATE_STATES = ['pending', 'error'] as const;

export interface SnailmailCountryNameValues {
  /** Whether the rendering context is snailmail_layout. */
  readonly snailmailLayout: boolean;
  /** res.country.code of the partner's country; null without a country. */
  readonly countryCode?: string | null;
  /** super().country_name, already resolved by the caller. */
  readonly fallback: string | null;
}

/**
 * country_name (res_partner.py:28-37): while rendering a letter, a known
 * country code returns its English Snailmail name; anything else is the
 * fallback name.
 */
export function computeSnailmailCountryName(values: SnailmailCountryNameValues): string | null {
  if (
    values.snailmailLayout &&
    values.countryCode &&
    Object.hasOwn(SNAILMAIL_COUNTRIES, values.countryCode)
  ) {
    return SNAILMAIL_COUNTRIES[values.countryCode];
  }
  return values.fallback;
}

export interface SnailmailAddressFormatValues {
  readonly snailmailLayout: boolean;
  readonly countryCode?: string | null;
  readonly street2?: string | null;
  /** super()._get_address_format(): the country address format or the base default. */
  readonly fallbackFormat: string;
}

/**
 * _get_address_format (res_partner.py:39-50): Germany puts both street lines
 * on one line (Pingen requirement, " // " separated), another street2 goes
 * after the street on the same line, and everything else is the base country
 * format.
 */
export function computeSnailmailAddressFormat(values: SnailmailAddressFormatValues): string {
  if (values.snailmailLayout && values.countryCode === 'DE') {
    const streetLine = values.street2 ? '%(street)s // %(street2)s' : '%(street)s';
    return streetLine + '\n%(zip)s %(city)s\n%(country_name)s';
  }
  if (values.snailmailLayout && values.street2) {
    return '%(street)s, %(street2)s\n%(city)s %(state_code)s %(zip)s\n%(country_name)s';
  }
  return values.fallbackFormat;
}
