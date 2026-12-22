// Pure port of the Polish VAT identifier helpers of Odoo 20's l10n_pl_edi
// and the generic VAT split they call.
//
// Sources:
//   odoo-old/odoo/tools/business_data.py:34-73 (split_vat)
//   odoo-old/addons/l10n_pl_edi/models/account_move.py:143-151
//     (get_vat_country / get_vat_number, local helpers of _l10n_pl_edi_get_xml_values)
//   python-stdnum stdnum.pl.nip (compact / validate), which split_vat uses for 'PL'

/** A VAT identifier split into its country prefix and its number. */
export interface SplitVat {
  readonly countryCode: string;
  readonly number: string;
}

const VAT_NA_VALUES: ReadonlySet<string> = new Set(['/', 'na', 'NA']);
// Countries whose stdnum VAT module split_vat deliberately skips (business_data.py:55-57).
const EXCLUDED_COUNTRY_CODES: ReadonlySet<string> = new Set(['CH', 'RO', 'RS', 'SM', 'US']);
const NIP_WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 6, 7] as const;

/** stdnum.pl.nip.compact: strip separators and the PL prefix, then uppercase. */
export function compactNip(value: string): string {
  let number = value.replace(/[ -]/g, '').toUpperCase().trim();
  if (number.startsWith('PL')) {
    number = number.slice(2);
  }
  return number;
}

/**
 * stdnum.pl.nip.validate: ten digits whose last digit is the weighted
 * checksum modulo 11; a checksum of 10 never matches a digit, so it is invalid.
 */
export function validateNip(value: string): boolean {
  const number = compactNip(value);
  if (!/^\d{10}$/.test(number)) {
    return false;
  }
  const checksum =
    number
      .slice(0, 9)
      .split('')
      .reduce((sum, digit, index) => sum + Number(digit) * NIP_WEIGHTS[index], 0) % 11;
  return checksum !== 10 && checksum === Number(number[9]);
}

/**
 * split_vat (business_data.py:34-73): the country code comes from the default
 * or the VAT's alphabetic prefix; the number is the PL NIP compact for 'PL',
 * otherwise the generic stdnum fallback (strip separators and the prefix).
 *
 * Gap: stdnum's per-country VAT compact for countries other than PL is not
 * ported, so those countries use Odoo's own fallback branch.
 */
export function splitVat(vat: string | null | undefined, defaultCountryCode = ''): SplitVat {
  const value = vat ?? '';
  const prefix = /^[A-Za-z]{2}/.test(value) ? value.slice(0, 2) : '';
  const countryCode = (defaultCountryCode || prefix).toUpperCase();

  if (!value || VAT_NA_VALUES.has(value)) {
    return { countryCode, number: '' };
  }

  // Odoo tries stdnum.compact for every country except the excluded ones.
  // Only the Polish NIP compact is ported; other countries fall through.
  if (countryCode === 'PL') {
    return { countryCode, number: compactNip(value) };
  }
  if (countryCode && !EXCLUDED_COUNTRY_CODES.has(countryCode)) {
    // stdnum compact for this country is a gap: use the fallback below.
  }

  let cleaned = value.replace(/[ .-]/g, '').toUpperCase();
  if (countryCode && cleaned.startsWith(countryCode)) {
    cleaned = cleaned.slice(countryCode.length);
  }
  return { countryCode, number: cleaned };
}

/**
 * get_vat_country (account_move.py:143-146): the two-letter prefix, or null for
 * no VAT and for VAT numbers that start with two digits (domestic numbers).
 */
export function vatCountryCode(vat: string | null | undefined): string | null {
  if (!vat || /^\d{1,2}$/.test(vat.slice(0, 2))) {
    return null;
  }
  return vat.slice(0, 2).toUpperCase();
}

/** get_vat_number (account_move.py:148-149): split_vat(vat)[1]. */
export function vatNumber(vat: string | null | undefined): string {
  return splitVat(vat).number;
}
