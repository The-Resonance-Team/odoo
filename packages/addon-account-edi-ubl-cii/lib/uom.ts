// Pure ports of the uom.uom UN/ECE code helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/uom_uom.py
//   _sanitize_vals                 :19-22
//   _compute_is_unece_code_supported :31-39
//
// The UN/ECE code is stored data; only the normalization and the country
// support decision are behavior.

/** Countries whose fiscal administration uses the UN/ECE code list (uom_uom.py:31-39). */
export const UNECE_CODE_SUPPORTED_COUNTRY_CODES: ReadonlySet<string> = new Set([
  'AL',
  'AD',
  'AM',
  'AT',
  'AZ',
  'BY',
  'BE',
  'BA',
  'BG',
  'CA',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'GE',
  'DE',
  'GR',
  'HU',
  'IS',
  'IE',
  'IL',
  'IT',
  'KZ',
  'KG',
  'LV',
  'LI',
  'LT',
  'LU',
  'MT',
  'MD',
  'MC',
  'ME',
  'NL',
  'MK',
  'NO',
  'PL',
  'PT',
  'RO',
  'RU',
  'SM',
  'RS',
  'SK',
  'SI',
  'ES',
  'SE',
  'CH',
  'TJ',
  'TR',
  'TM',
  'UA',
  'GB',
  'US',
  'UZ',
  'JO',
  'JP',
  'AU',
  'NZ',
  'MY',
  'SA',
  'SG',
]);

export interface UneceCodeVals {
  readonly uneceCode?: string | null;
}

/**
 * _sanitize_vals (uom_uom.py:19-22): a provided UN/ECE code is uppercased;
 * an absent or empty one is left untouched. The create/write are the caller's.
 */
export function sanitizeUneceCodeVals<T extends UneceCodeVals>(vals: T): T {
  if (vals.uneceCode) {
    return { ...vals, uneceCode: vals.uneceCode.toUpperCase() };
  }
  return vals;
}

/** _compute_is_unece_code_supported (uom_uom.py:31-39): the company fiscal country is in the list. */
export function isUneceCodeSupported(countryCode: string | null | undefined): boolean {
  return (
    countryCode !== null &&
    countryCode !== undefined &&
    UNECE_CODE_SUPPORTED_COUNTRY_CODES.has(countryCode)
  );
}
