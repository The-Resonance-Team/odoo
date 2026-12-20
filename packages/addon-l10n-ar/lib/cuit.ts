/**
 * Argentinian identifier checks used by l10n_ar.
 *
 * l10n_ar does not implement these itself: CUIT/CUIL and DNI are the
 * `validation_function`s of the AR identifier metadata
 * (tools/partner_identifiers.py:97-106), CUIT formatting is
 * `stdnum.ar.cuit.format` (models/res_partner.py:65-77) and the bank account
 * type is `stdnum.ar.cbu.validate` (models/res_partner_bank.py:17-22).
 * The algorithms below reproduce python-stdnum's `stdnum.ar` modules.
 */

/** The python-stdnum exception each check can raise, as a value. */
export type ArIdentifierError =
  | 'invalid_format'
  | 'invalid_length'
  | 'invalid_component'
  | 'invalid_checksum';

/** `validate()` returns the compacted number, or the first failing check. */
export type ArIdentifierResult =
  | { readonly valid: true; readonly value: string }
  | { readonly valid: false; readonly error: ArIdentifierError };

const invalid = (error: ArIdentifierError): ArIdentifierResult => ({ valid: false, error });
const valid = (value: string): ArIdentifierResult => ({ valid: true, value });

/** python-stdnum `clean(number, deletechars)`: drop the characters, then trim. */
function clean(value: string, deleteChars: readonly string[]): string {
  return [...value]
    .filter((char) => !deleteChars.includes(char))
    .join('')
    .trim();
}

/** `stdnum.ar.cuit.compact`: strips spaces and dashes only. */
export function compactCuit(value: string): string {
  return clean(value, [' ', '-']);
}

/** `stdnum.ar.cuit.calc_check_digit` (weights 5,4,3,2,7,6,5,4,3,2). */
export function cuitCheckDigit(number: string): string {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const;
  let sum = 0;
  const length = Math.min(weights.length, number.length);
  for (let index = 0; index < length; index += 1) {
    sum += (weights[index] as number) * Number(number[index]);
  }
  return '012345678990'[11 - (sum % 11)] as string;
}

/** `stdnum.ar.cuit._cuit_tpes`: the CUIT prefixes the library accepts. */
export const AR_CUIT_PREFIXES = [
  '20',
  '23',
  '24',
  '27',
  '30',
  '33',
  '34',
  '50',
  '51',
  '55',
] as const;

/** `stdnum.ar.cuit.validate`: length, digits, known prefix, check digit. */
export function validateCuit(value: string): ArIdentifierResult {
  const number = compactCuit(value);
  if (number.length !== 11) return invalid('invalid_length');
  if (!/^[0-9]+$/.test(number)) return invalid('invalid_format');
  if (!(AR_CUIT_PREFIXES as readonly string[]).includes(number.slice(0, 2))) {
    return invalid('invalid_component');
  }
  if (cuitCheckDigit(number.slice(0, -1)) !== number.slice(-1)) return invalid('invalid_checksum');
  return valid(number);
}

export function isValidCuit(value: string): boolean {
  return validateCuit(value).valid;
}

/** `stdnum.ar.cuit.format`: `{prefix}-{number}-{check}`, without validating. */
export function formatCuit(value: string): string {
  const number = compactCuit(value);
  return `${number.slice(0, 2)}-${number.slice(2, 10)}-${number.slice(10)}`;
}

/** `stdnum.ar.dni.compact`: strips spaces and dots only. */
export function compactDni(value: string): string {
  return clean(value, [' ', '.']);
}

/** `stdnum.ar.dni.validate`: digits, 7 or 8 of them. */
export function validateDni(value: string): ArIdentifierResult {
  const number = compactDni(value);
  if (!/^[0-9]+$/.test(number)) return invalid('invalid_format');
  if (number.length !== 7 && number.length !== 8) return invalid('invalid_length');
  return valid(number);
}

export function isValidDni(value: string): boolean {
  return validateDni(value).valid;
}

/** `stdnum.ar.dni.format`, preserving its leading-empty-part quirk for 7 digits. */
export function formatDni(value: string): string {
  const number = compactDni(value);
  return [number.slice(0, -6), number.slice(-6, -3), number.slice(-3)].join('.');
}

/** `stdnum.ar.cbu.compact`: strips spaces and dashes only. */
export function compactCbu(value: string): string {
  return clean(value, [' ', '-']);
}

/** `stdnum.ar.cbu.calc_check_digit` (weights 3,1,7,9 over the reversed number). */
export function cbuCheckDigit(number: string): string {
  const weights = [3, 1, 7, 9] as const;
  let sum = 0;
  [...number].reverse().forEach((digit, index) => {
    sum += Number(digit) * (weights[index % 4] as number);
  });
  return String((10 - (sum % 10)) % 10);
}

/** `stdnum.ar.cbu.validate`: 22 digits, a bank check digit and an account one. */
export function validateCbu(value: string): ArIdentifierResult {
  const number = compactCbu(value);
  if (number.length !== 22) return invalid('invalid_length');
  if (!/^[0-9]+$/.test(number)) return invalid('invalid_format');
  if (cbuCheckDigit(number.slice(0, 7)) !== number[7]) return invalid('invalid_checksum');
  if (cbuCheckDigit(number.slice(8, -1)) !== number.slice(-1)) return invalid('invalid_checksum');
  return valid(number);
}

export function isValidCbu(value: string): boolean {
  return validateCbu(value).valid;
}

/** `stdnum.ar.cbu.format`: bank block, space, account block. */
export function formatCbu(value: string): string {
  const number = compactCbu(value);
  return `${number.slice(0, 8)} ${number.slice(8)}`;
}
