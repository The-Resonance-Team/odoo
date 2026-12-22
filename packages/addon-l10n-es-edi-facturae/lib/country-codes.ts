// Facturae country codes: ISO 3166-1 alpha-2 to the alpha-3 code the XML uses.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:20-50
// (Odoo 20 @ 67611077d3ee), COUNTRY_CODE_MAP and its reversed copy. The data
// lives in country-codes.json; this file is its typed accessor.

import { FacturaeError } from './errors';
import countryCodeMap from './country-codes.json';

/** account_move.py:20-49: the whole alpha-2 to alpha-3 table. */
export const COUNTRY_CODE_MAP: Readonly<Record<string, string>> = Object.freeze(countryCodeMap);

/** account_move.py:50: the reverse table, alpha-3 to alpha-2. */
export const REVERSED_COUNTRY_CODE: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(Object.entries(countryCodeMap).map(([alpha2, alpha3]) => [alpha3, alpha2])),
);

/**
 * `COUNTRY_CODE_MAP[code]` (account_move.py:271, 536, ...): Odoo raises
 * KeyError for a code outside the table; the port raises FacturaeError.
 */
export function countryCodeToIso3(code: string | null | undefined): string {
  const iso3 = code === null || code === undefined ? undefined : COUNTRY_CODE_MAP[code];
  if (iso3 === undefined) {
    throw new FacturaeError(
      `Country code ${String(code)} is not in the Facturae country code table.`,
    );
  }
  return iso3;
}

/** `REVERSED_COUNTRY_CODE.get(code)` (account_move.py:667): undefined when unknown. */
export function iso3ToCountryCode(code: string | null | undefined): string | undefined {
  return code === null || code === undefined ? undefined : REVERSED_COUNTRY_CODE[code];
}
