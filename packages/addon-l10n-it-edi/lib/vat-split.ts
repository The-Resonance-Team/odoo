// VAT country splitting for Italian EDI partner values.
//
// Source: odoo-old/odoo/tools/business_data.py:34-67 (split_vat). The stdnum
// per-country VAT modules are only needed for the countries the addon's tests
// exercise; every other country falls back to Odoo's own prefix strip.

import { compactItVat } from './vat';

export function cleanVat(number: string, deleteChars: string): string {
  let out = '';
  for (const char of number) {
    if (!deleteChars.includes(char)) out += char;
  }
  return out.trim();
}

// Countries whose VAT compact is not a plain prefix strip (split_vat's list).
const SPLIT_VAT_EXCLUDED = ['CH', 'RO', 'RS', 'SM', 'US'];
// Countries whose VAT module is implemented per country in the port.
const GENERIC_VAT_COMPACT_COUNTRIES = ['IT', 'ES', 'FR', 'DE', 'NL', 'BE', 'PT', 'AT', 'LU', 'IE'];

/**
 * split_vat (business_data.py:34-67): return [country code, VAT without its
 * country prefix]. A placeholder VAT is empty; an excluded country keeps the
 * cleaned VAT; the supported EU countries compact their VAT.
 */
export function splitVat(vat: string, defaultCountryCode = ''): [string, string] {
  let countryCode = defaultCountryCode || (/^[A-Za-z]{2}/.test(vat) ? vat.slice(0, 2) : '');
  countryCode = countryCode.toUpperCase();

  if (!vat || vat === '/' || vat === 'na' || vat === 'NA') {
    return [countryCode, ''];
  }

  if (
    countryCode &&
    !SPLIT_VAT_EXCLUDED.includes(countryCode) &&
    GENERIC_VAT_COMPACT_COUNTRIES.includes(countryCode)
  ) {
    return [countryCode, compactCountryVat(countryCode, vat)];
  }

  let normalized = cleanVat(vat, ' .-').toUpperCase();
  if (countryCode) {
    normalized = normalized.startsWith(countryCode)
      ? normalized.slice(countryCode.length)
      : normalized;
  }
  return [countryCode, normalized];
}

function compactCountryVat(countryCode: string, vat: string): string {
  if (countryCode === 'IT') return compactItVat(vat);
  let normalized = cleanVat(vat, ' .-/:').toUpperCase();
  if (normalized.startsWith(countryCode)) normalized = normalized.slice(countryCode.length);
  return normalized;
}
