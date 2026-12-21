/**
 * Greek VAT (FPA / ΦΠΑ / ΑΦΜ) validation.
 *
 * Odoo 20: odoo/addons/base/models/res_partner.py:2013-2020 `check_vat_gr`
 * compacts the number with python-stdnum's gr.vat module, accepts five Infile
 * EDI test numbers unconditionally, and otherwise delegates to
 * `gr_vat.is_valid`. python-stdnum is pinned in requirements.txt:46-47
 * (1.19 for Python 3.11-3.13, 2.2 for 3.14+); stdnum/gr/vat.py is identical in
 * both: a 9-digit number whose last digit is
 * `(checksum * 2) % 11 % 10` over the first eight, accumulated as
 * `checksum = checksum * 2 + digit`.
 */

/** Odoo's Infile EDI test VAT numbers, accepted by `check_vat_gr` before stdnum. */
export const GR_VAT_TEST_NUMBERS: readonly string[] = [
  '047747270',
  '047747210',
  '047747220',
  '117747270',
  '127747270',
];

/**
 * stdnum gr.vat.compact: strip ' -./:' separators and whitespace, upper-case,
 * drop a leading EL or GR, and restore the leading zero of the old 8-digit
 * format.
 */
export function grVatCompact(number: string): string {
  // stdnum clean() removes exactly ' -./:' (an internal tab survives), then
  // upper() and strip() run; keep that order and set.
  let compact = number
    .replace(/[ \-./:]/g, '')
    .toUpperCase()
    .trim();
  if (compact.startsWith('EL') || compact.startsWith('GR')) compact = compact.slice(2);
  if (compact.length === 8) compact = `0${compact}`;
  return compact;
}

/**
 * stdnum gr.vat.calc_check_digit for the digits without the check digit.
 * Throws on a non-digit like the Python int() does.
 */
export function grVatCheckDigit(number: string): string {
  if (!/^\d+$/.test(number)) throw new Error('grVatCheckDigit expects digits only');
  let checksum = 0;
  for (const digit of number) checksum = checksum * 2 + Number(digit);
  return String(((checksum * 2) % 11) % 10);
}

/** stdnum gr.vat.validate: format, length and check digit; returns the compact number. */
export function validateGrVat(number: string): { valid: boolean; compact: string } {
  const compact = grVatCompact(number);
  if (!/^\d+$/.test(compact)) return { valid: false, compact };
  if (compact.length !== 9) return { valid: false, compact };
  const valid = grVatCheckDigit(compact.slice(0, -1)) === compact.slice(-1);
  return { valid, compact };
}

/** stdnum gr.vat.is_valid. */
export function isValidGrVat(number: string): boolean {
  return validateGrVat(number).valid;
}

/**
 * Odoo's `check_vat_gr` (res_partner.py:2013-2020): the compacted test
 * numbers pass, everything else goes through the stdnum check.
 */
export function checkGrVat(vat: string): boolean {
  const compact = grVatCompact(vat);
  if (GR_VAT_TEST_NUMBERS.includes(compact)) return true;
  return isValidGrVat(compact);
}
