// Pure port of the Chile RUT/RUN tax id validation.
//
// Source: odoo-old/addons/l10n_cl/tools/partner_identifiers.py:8-18 uses
// python-stdnum's `cl_rut.validate` as the CL_RUN validation function; the
// stdnum implementation itself is an external dependency, not part of the
// pinned Odoo tree. This port reproduces its documented modulo-11 algorithm
// (weights 2..7 from the right) and its three failure classes.

const RUT_SEPARATORS = /[\s.-]/g;

/** The check character alphabet: 11 - (sum % 11), where 10 is 'K' and 11 is '0'. */
const CHECK_CHARS = '0123456789K';

/**
 * stdnum's `compact`: strip spaces, dots and dashes, uppercase the check
 * character. A RUT is therefore '76201224-3', '76.201.224-3' or '762012243'.
 */
export function compactRut(value: string): string {
  return value.replace(RUT_SEPARATORS, '').toUpperCase();
}

/**
 * stdnum's `calc_check_digit`: multiply the body's digits from the right by
 * 2, 3, 4, 5, 6, 7, 2, 3, ... and map 11 - (sum % 11) to '0'-'9'/'K'.
 */
export function rutCheckDigit(body: string): string {
  let sum = 0;
  let weight = 2;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * weight;
    weight = weight === 7 ? 2 : weight + 1;
  }
  return CHECK_CHARS[(11 - (sum % 11)) % 11] ?? '';
}

/** Why a RUT fails, following stdnum's exception classes. */
export type RutError = 'invalid_length' | 'invalid_format' | 'invalid_checksum';

export type RutValidation =
  | { readonly valid: true; readonly rut: string }
  | { readonly valid: false; readonly error: RutError };

/**
 * stdnum's `validate`: a valid RUT has a body of at least 7 digits and a
 * matching check character. Returns the compact number (digits plus the check
 * character), as stdnum does, or the failure class.
 */
export function validateRut(value: string): RutValidation {
  const rut = compactRut(value);
  if (rut.length < 8) return { valid: false, error: 'invalid_length' };
  const body = rut.slice(0, -1);
  if (!/^[0-9]+$/.test(body)) return { valid: false, error: 'invalid_format' };
  if (rut.slice(-1) !== rutCheckDigit(body)) return { valid: false, error: 'invalid_checksum' };
  return { valid: true, rut };
}

/** stdnum's `is_valid` shorthand. */
export function isValidRut(value: string): boolean {
  return validateRut(value).valid;
}

/**
 * `_format_dotted_vat_cl` (res_partner.py:34-37): the integer body gets
 * thousands separators ('.') and the check character follows after a dash.
 * Odoo splits on '-' and indexes [1], so a value without a dash raises
 * IndexError there; this port throws a RangeError with a clear message.
 */
export function formatDottedVatCl(vat: string): string {
  const parts = vat.split('-');
  const body = parts[0];
  const check = parts[1];
  if (body === undefined || check === undefined) {
    throw new RangeError(`formatDottedVatCl: '${vat}' has no check-character separator`);
  }
  // Python int() accepts an optional sign and digits only; parseInt would
  // silently truncate '76A01224' to 76.
  if (!/^[+-]?[0-9]+$/.test(body)) {
    throw new TypeError(`formatDottedVatCl: '${body}' is not an integer`);
  }
  const number = Number(body);
  return `${number.toLocaleString('en-US').replaceAll(',', '.')}-${check}`;
}
