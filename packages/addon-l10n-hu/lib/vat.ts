// Hungarian VAT/TIN helpers, ported from Odoo 20 core (base) res.partner.
//
// l10n_hu itself only computes l10n_hu_eu_vat
// (l10n_hu/models/res_partner.py:7-15) on top of the core helpers. The ORM
// dispatch (_run_vat_checks, country groups, partner recordsets) is not
// ported: these functions take plain strings.

/** `_check_tin_hu_individual_re`: an individual TIN starts with 8 and has 10 digits. */
const HU_INDIVIDUAL_RE = /^8\d{9}$/;
/** `_check_tin_hu_companies_re`: 8 digits, tax type 1-5, 2-digit region, dashes optional. */
const HU_COMPANIES_RE = /^\d{8}-?[1-5]-?\d{2}$/;
/** `_check_tin_hu_european_re`: the EU-format 8-digit number. */
const HU_EUROPEAN_RE = /^\d{8}$/;

/** ANUM weights (python-stdnum stdnum/hu/anum.py `checksum`). */
const HU_ANUM_WEIGHTS = [9, 7, 3, 1, 9, 7, 3, 1] as const;

/** What the Odoo HU patterns recognize in a raw VAT value. */
export type HuVatKind = 'company' | 'individual' | 'european';

/**
 * First Odoo HU pattern that matches the raw value, in Odoo's order
 * (base res_partner.py:2034-2036, :2047-2055), or null.
 */
export function huVatKind(vat: string): HuVatKind | null {
  if (HU_COMPANIES_RE.test(vat)) return 'company';
  if (HU_INDIVIDUAL_RE.test(vat)) return 'individual';
  if (HU_EUROPEAN_RE.test(vat)) return 'european';
  return null;
}

/**
 * Minimal representation of a HU VAT number: uppercase, spaces and dashes
 * removed, a leading HU prefix stripped. This is the HU case of Odoo's
 * split_vat (odoo/tools/business_data.py:34-72) with
 * default_country_code='hu', which delegates to stdnum hu/anum.py `compact`.
 */
export function compactHuVat(vat: string): string {
  const cleaned = vat.replace(/[ -]/g, '').trim().toUpperCase();
  return cleaned.startsWith('HU') ? cleaned.slice(2) : cleaned;
}

/** `split_vat(vat, default_country_code='hu')`: country code and compact number. */
export function splitHuVat(vat: string): { readonly countryCode: string; readonly number: string } {
  const countryCode = 'HU';
  if (!vat || vat === '/' || vat === 'na' || vat === 'NA') return { countryCode, number: '' };
  return { countryCode, number: compactHuVat(vat) };
}

/**
 * ANUM weighted checksum of an 8-digit number: weights 9,7,3,1,9,7,3,1
 * summed modulo 10; a valid number gives 0 (stdnum/hu/anum.py `checksum`).
 * The caller passes exactly 8 ASCII digits.
 */
export function huVatChecksum(number: string): number {
  let sum = 0;
  for (let index = 0; index < HU_ANUM_WEIGHTS.length; index += 1) {
    sum += (HU_ANUM_WEIGHTS[index] as number) * Number(number[index] ?? '0');
  }
  return sum % 10;
}

/**
 * stdnum hu/anum.py `validate` as a boolean: 8 digits after compacting and a
 * checksum of 0. Odoo reaches this through `check_vat_hu`'s last line
 * (base res_partner.py:2057).
 */
export function isValidHuAnum(vat: string): boolean {
  const number = compactHuVat(vat);
  if (!/^[0-9]+$/.test(number)) return false;
  if (number.length !== 8) return false;
  return huVatChecksum(number) === 0;
}

/**
 * `check_vat_hu` (base res_partner.py:2038-2057): the three Odoo patterns
 * accept the value syntactically, otherwise the ANUM checksum decides.
 * Only ASCII digits are covered; Python's \d and str.isdigit also accept
 * other Unicode decimal digits, which this port does not.
 */
export function checkHuVat(vat: string): boolean {
  if (huVatKind(vat) !== null) return true;
  return isValidHuAnum(vat);
}

/**
 * `format_vat_hu` (base res_partner.py:2416-2421): put the dashes back into
 * a company TIN (xxxxxxxx-y-zz); other values return the compact number.
 */
export function formatHuVat(vat: string): string {
  const { number } = splitHuVat(vat);
  if (HU_COMPANIES_RE.test(number)) {
    return `${number.slice(0, 8)}-${number[8] ?? ''}-${number.slice(9, 11)}`;
  }
  return number;
}

/**
 * `_convert_hu_local_to_eu_vat` (base res_partner.py:1913-1917): a company
 * TIN or a bare 8-digit number becomes HU + its first 8 digits; anything else
 * has no EU form. Odoo returns False; this port returns null.
 */
export function convertHuLocalToEuVat(localVat: string): string | null {
  if (HU_COMPANIES_RE.test(localVat) || HU_EUROPEAN_RE.test(localVat)) {
    return `HU${localVat.slice(0, 8)}`;
  }
  return null;
}

/**
 * `_compute_l10n_hu_eu_vat` (l10n_hu/models/res_partner.py:9-15): the EU VAT
 * of a partner, or null when the VAT is empty or '/'.
 */
export function l10nHuEuVat(vat: string | null | undefined): string | null {
  if (vat && vat !== '/') return convertHuLocalToEuVat(vat);
  return null;
}
