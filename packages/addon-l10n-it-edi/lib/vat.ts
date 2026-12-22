// Italian tax identifiers: VAT (Partita IVA), Codice Fiscale and VAT split.
//
// Sources:
// - odoo-old/addons/l10n_it_edi/models/res_partner.py:2 (stdnum import),
//   :126-140 (_l10n_it_edi_normalized_codice_fiscale), :153-156
//   (validate_codice_fiscale), :248-253 (_l10n_it_edi_is_italian).
// - odoo-old/addons/l10n_it_edi/models/account_move.py:1630-1665
//   (_l10n_it_edi_get_partner_info: _code_re, iva.is_valid).
// - odoo-old/odoo/tools/business_data.py:34-67 (split_vat).
// The stdnum algorithms are python-stdnum's stdnum/it/iva.py and
// stdnum/it/codicefiscale.py; Odoo 20 vendors python-stdnum.

/** Error raised by the stdnum validators, one code per stdnum exception. */
export type ItTaxIdErrorCode =
  | 'invalid_format'
  | 'invalid_length'
  | 'invalid_component'
  | 'invalid_checksum';

export class ItTaxIdError extends Error {
  readonly code: ItTaxIdErrorCode;

  constructor(code: ItTaxIdErrorCode, message: string) {
    super(message);
    this.name = 'ItTaxIdError';
    this.code = code;
  }
}

/** stdnum.util.clean: delete the given characters, then strip surrounding whitespace. */
function clean(number: string, deleteChars: string): string {
  let out = '';
  for (const char of number) {
    if (!deleteChars.includes(char)) out += char;
  }
  return out.trim();
}

/** stdnum.luhn.checksum: sum of the digits, doubling every second digit from the right. */
function luhnChecksum(number: string): number {
  let sum = 0;
  let double = false;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10;
}

/** res.partner.has_vat (base res_partner.py:942-945): not a placeholder. */
export function hasVat(vat: string | false | null | undefined): boolean {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/** stdnum.it.iva.compact: strip separators, uppercase, drop the IT prefix. */
export function compactItVat(number: string): string {
  let vat = clean(number, ' -:').toUpperCase();
  if (vat.startsWith('IT')) vat = vat.slice(2);
  return vat;
}

/**
 * stdnum.it.iva.validate: 11 digits, a non-zero first seven digits, a real
 * province code and the Luhn check digit. Returns the compacted number.
 */
export function validateItVat(number: string): string {
  const vat = compactItVat(number);
  if (!/^\d+$/.test(vat) || Number(vat.slice(0, 7)) === 0) {
    throw new ItTaxIdError('invalid_format', 'Invalid VAT number format');
  }
  if (vat.length !== 11) {
    throw new ItTaxIdError('invalid_length', 'Invalid VAT number length');
  }
  const province = vat.slice(7, 10);
  if (
    !(province >= '001' && province <= '100') &&
    !['120', '121', '888', '999'].includes(province)
  ) {
    throw new ItTaxIdError('invalid_component', 'Invalid VAT province code');
  }
  if (luhnChecksum(vat) !== 0) {
    throw new ItTaxIdError('invalid_checksum', 'Invalid VAT number checksum');
  }
  return vat;
}

/** stdnum.it.iva.is_valid: validate() with every validation error mapped to false. */
export function isValidItVat(number: string): boolean {
  try {
    return Boolean(validateItVat(number));
  } catch (error) {
    if (error instanceof ItTaxIdError) return false;
    throw error;
  }
}

/** stdnum.it.codicefiscale.compact: strip separators and uppercase. */
export function compactCodiceFiscale(number: string): string {
  return clean(number, ' -:').toUpperCase();
}

/**
 * stdnum.it.codicefiscale._code_re: the personal-code shape, including the
 * omocodia substitutions (letters for digits).
 */
export const PERSONAL_CODICE_FISCALE_RE =
  /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;

/** Whether the code has the personal (16-character) shape, as Odoo's _code_re.match decides. */
export function isPersonalCodiceFiscale(number: string): boolean {
  return PERSONAL_CODICE_FISCALE_RE.test(compactCodiceFiscale(number));
}

const ODD_VALUES: Record<string, number> = {
  '0': 1,
  '1': 0,
  '2': 5,
  '3': 7,
  '4': 9,
  '5': 13,
  '6': 15,
  '7': 17,
  '8': 19,
  '9': 21,
  A: 1,
  B: 0,
  C: 5,
  D: 7,
  E: 9,
  F: 13,
  G: 15,
  H: 17,
  I: 19,
  J: 21,
  K: 2,
  L: 4,
  M: 18,
  N: 20,
  O: 11,
  P: 3,
  Q: 6,
  R: 8,
  S: 12,
  T: 14,
  U: 16,
  V: 10,
  W: 22,
  X: 25,
  Y: 24,
  Z: 23,
};
const EVEN_VALUES: Record<string, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  A: 0,
  B: 1,
  C: 2,
  D: 3,
  E: 4,
  F: 5,
  G: 6,
  H: 7,
  I: 8,
  J: 9,
  K: 10,
  L: 11,
  M: 12,
  N: 13,
  O: 14,
  P: 15,
  Q: 16,
  R: 17,
  S: 18,
  T: 19,
  U: 20,
  V: 21,
  W: 22,
  X: 23,
  Y: 24,
  Z: 25,
};
// stdnum maps the omocodia letters onto the same values as the digits they replace.
const DATE_DIGITS: Record<string, number> = {
  ...Object.fromEntries([...'0123456789'].map((char, index) => [char, index])),
  ...Object.fromEntries([...'LMNPQRSTUV'].map((char, index) => [char, index])),
};
const MONTH_DIGITS: Record<string, number> = Object.fromEntries(
  [...'ABCDEHLMPRST'].map((char, index) => [char, index]),
);

/** stdnum.it.codicefiscale.calc_check_digit: the control letter for the first 15 characters. */
export function calcCodiceFiscaleCheckDigit(number: string): string {
  const code = [...number].reduce((sum, char, index) => {
    const value = index % 2 === 0 ? ODD_VALUES[char] : EVEN_VALUES[char];
    if (value === undefined) throw new ItTaxIdError('invalid_format', `Invalid character ${char}`);
    return sum + value;
  }, 0);
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[code % 26];
}

/**
 * stdnum.it.codicefiscale.get_birth_date: decode the birth date, with the
 * two-digit year placed in [minyear, minyear + 100).
 */
export function getCodiceFiscaleBirthDate(number: string, minYear = 1920): Date {
  const code = compactCodiceFiscale(number);
  if (code.length !== 16) {
    throw new ItTaxIdError('invalid_component', 'Invalid fiscal code length');
  }
  const day = (DATE_DIGITS[code[9]] * 10 + DATE_DIGITS[code[10]]) % 40;
  const month = MONTH_DIGITS[code[8]] + 1;
  let year = DATE_DIGITS[code[6]] * 10 + DATE_DIGITS[code[7]];
  year += Math.floor(minYear / 100) * 100;
  if (year < minYear) year += 100;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (!(day >= 1 && day <= daysInMonth && month >= 1 && month <= 12)) {
    throw new ItTaxIdError('invalid_component', 'Invalid birth date in fiscal code');
  }
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * stdnum.it.codicefiscale.validate: an 11-digit code is an Italian VAT, a
 * 16-character one needs the personal shape, the check letter and a real
 * birth date.
 */
export function validateCodiceFiscale(number: string): string {
  const code = compactCodiceFiscale(number);
  if (code.length === 11) return validateItVat(code);
  if (code.length !== 16) {
    throw new ItTaxIdError('invalid_length', 'Invalid fiscal code length');
  }
  if (!PERSONAL_CODICE_FISCALE_RE.test(code)) {
    throw new ItTaxIdError('invalid_format', 'Invalid fiscal code format');
  }
  if (calcCodiceFiscaleCheckDigit(code.slice(0, 15)) !== code[15]) {
    throw new ItTaxIdError('invalid_checksum', 'Invalid fiscal code checksum');
  }
  getCodiceFiscaleBirthDate(code);
  return code;
}

/** stdnum.it.codicefiscale.is_valid: validate() with validation errors mapped to false. */
export function isValidCodiceFiscale(number: string): boolean {
  try {
    return Boolean(validateCodiceFiscale(number));
  } catch (error) {
    if (error instanceof ItTaxIdError) return false;
    throw error;
  }
}
