// Irish VAT number validation, ported from Odoo 20 core (base).
//
// Odoo's check_vat_ie (odoo/addons/base/models/res_partner.py:2082-2083)
// delegates to python-stdnum ie/vat.py is_valid; Odoo's requirements pin
// python-stdnum 1.19 (2.2 on Python 3.14). l10n_ie itself defines no VAT
// code. The ORM dispatch (_run_vat_checks, split_vat, recordsets) is not
// ported: these functions take plain strings.

/** Check alphabet: the check character is an index into this 23-letter string. */
const IE_ALPHABET = 'WABCDEFGHIJKLMNOPQRSTUV';

/** Letters and symbols accepted in the second position of an old-style number. */
const IE_OLD_STYLE_SECOND = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ+*';

/** Why a value is not a valid IE VAT number; 'valid' when it is. */
export type IeVatValidation = 'valid' | 'invalid_format' | 'invalid_length' | 'invalid_checksum';

/** Python's `all(x in '0123456789' for x in value)`, true for ''. */
function isDigits(value: string): boolean {
  return [...value].every((char) => char >= '0' && char <= '9');
}

/**
 * stdnum ie/vat.py `compact`: uppercase, drop spaces and dashes, strip a
 * leading IE country code.
 */
export function compactIeVat(vat: string): string {
  const cleaned = vat.replace(/[ -]/g, '').toUpperCase().trim();
  return cleaned.startsWith('IE') ? cleaned.slice(2) : cleaned;
}

/**
 * stdnum ie/vat.py `calc_check_digit`: zero-fill to 7 characters, weight the
 * first seven digits 8..2, weight the ninth character (when present) by 9,
 * take the sum modulo 23 and index the alphabet. Returns null when the
 * ninth character is outside the alphabet (Python raises ValueError there).
 */
export function calcIeVatCheckDigit(number: string): string | null {
  const compact = compactIeVat(number).padStart(7, '0');
  let sum = 0;
  for (let index = 0; index < 7; index += 1) {
    sum += (8 - index) * Number(compact[index] ?? '0');
  }
  const tail = compact.slice(7);
  if (tail.length > 0) {
    const tailIndex = IE_ALPHABET.indexOf(tail);
    if (tailIndex < 0) return null;
    sum += 9 * tailIndex;
  }
  return IE_ALPHABET[sum % 23] ?? null;
}

/**
 * stdnum ie/vat.py `validate` as a code. The checks run in Python's order:
 * format of the head, alphabet of the characters after position 7, length,
 * then the check digit for the new (all-digit head) or old style number.
 */
export function validateIeVat(vat: string): IeVatValidation {
  const number = compactIeVat(vat);
  if (!isDigits(number.slice(0, 1)) || !isDigits(number.slice(2, 7))) return 'invalid_format';
  if (![...number.slice(7)].every((char) => IE_ALPHABET.includes(char))) return 'invalid_format';
  if (number.length !== 8 && number.length !== 9) return 'invalid_length';
  if (isDigits(number.slice(0, 7))) {
    // New system: 7 digits followed by 1 or 2 letters.
    const expected = calcIeVatCheckDigit(number.slice(0, 7) + number.slice(8));
    return expected !== null && number[7] === expected ? 'valid' : 'invalid_checksum';
  }
  if (IE_OLD_STYLE_SECOND.includes(number[1] ?? '')) {
    // Old system: the second character is a letter or symbol.
    const expected = calcIeVatCheckDigit(number.slice(2, 7) + number[0]);
    return expected !== null && number[7] === expected ? 'valid' : 'invalid_checksum';
  }
  return 'invalid_format';
}

/** `check_vat_ie` (res_partner.py:2082-2083): stdnum is_valid. */
export function checkIeVat(vat: string): boolean {
  return validateIeVat(vat) === 'valid';
}

/**
 * stdnum ie/vat.py `convert`: an old-style 8-character number with a letter
 * in the second position becomes the new 8-digit layout; other values are
 * returned compacted unchanged. Odoo does not call it.
 */
export function convertIeVat(vat: string): string {
  const number = compactIeVat(vat);
  if (number.length === 8 && !isDigits(number.slice(1, 2))) {
    return `0${number.slice(2, 7)}${number[0] ?? ''}${number.slice(7)}`;
  }
  return number;
}
