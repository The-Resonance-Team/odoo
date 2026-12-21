/**
 * Turkish tax number validation, the pure part of
 * res.partner.check_vat_tr (odoo/addons/base/models/res_partner.py:2236-2237):
 *
 *   return stdnum.util.get_cc_module('tr', 'tckimlik').is_valid(vat) \
 *       or stdnum.util.get_cc_module('tr', 'vkn').is_valid(vat)
 *
 * The two stdnum modules are python-stdnum (requirements.txt:46-47):
 * stdnum/tr/tckimlik.py and stdnum/tr/vkn.py. Only the boolean `is_valid`
 * behavior is ported, not stdnum's exception types: a caller gets false, not
 * InvalidLength/InvalidFormat/InvalidChecksum.
 */

/** Python's non-negative modulo, unlike JavaScript's sign-preserving % operator. */
function mod10(value: number): number {
  return ((value % 10) + 10) % 10;
}

/** compact(number) in both TR modules is stdnum.util.clean(number): surrounding whitespace only. */
export function compactTrTaxNumber(value: string): string {
  return value.trim();
}

/**
 * T.C. Kimlik No check, stdnum/tr/tckimlik.py validate(): 11 digits, never
 * starting with 0, and two check digits. The first is
 * (10 - (3*(d1+d3+...+d9) + (d2+d4+...+d8))) % 10, the second is
 * (first + d1+...+d9) % 10.
 */
export function isValidTckimlik(value: string): boolean {
  const number = compactTrTaxNumber(value);
  if (!/^[0-9]+$/.test(number) || number.startsWith('0')) return false;
  if (number.length !== 11) return false;
  const digits = [...number].map(Number);
  const odd = digits[0]! + digits[2]! + digits[4]! + digits[6]! + digits[8]!;
  const even = digits[1]! + digits[3]! + digits[5]! + digits[7]!;
  const first = mod10(10 - (3 * odd + even));
  const second = mod10(first + digits.slice(0, 9).reduce((sum, digit) => sum + digit, 0));
  return number.slice(9) === `${first}${second}`;
}

/**
 * VKN check digit, stdnum/tr/vkn.py calc_check_digit(): walking the first
 * nine digits from the right (i = 1..9),
 * c1 = (digit + i) % 10; if c1, sum += (c1 * 2**i) % 9 or 9. The check digit
 * is (10 - sum) % 10.
 */
export function vknCheckDigit(firstNine: string): string {
  let sum = 0;
  const digits = [...firstNine].map(Number);
  for (let i = 1; i <= 9; i += 1) {
    const c1 = (digits[9 - i]! + i) % 10;
    if (c1) sum += (c1 * 2 ** i) % 9 || 9;
  }
  return String(mod10(10 - sum));
}

/** VKN check, stdnum/tr/vkn.py validate(): 10 digits with a check digit. */
export function isValidVkn(value: string): boolean {
  const number = compactTrTaxNumber(value);
  if (!/^[0-9]+$/.test(number)) return false;
  if (number.length !== 10) return false;
  return vknCheckDigit(number.slice(0, 9)) === number[9];
}

export type TrTaxNumberKind = 'tckimlik' | 'vkn';

/**
 * res.partner.check_vat_tr: the T.C. Kimlik check runs first, then VKN.
 * Returns which check accepted the number, or null.
 */
export function trTaxNumberKind(value: string): TrTaxNumberKind | null {
  if (isValidTckimlik(value)) return 'tckimlik';
  if (isValidVkn(value)) return 'vkn';
  return null;
}

/** res.partner.check_vat_tr as a boolean. */
export function isValidTrTaxNumber(value: string): boolean {
  return trTaxNumberKind(value) !== null;
}
