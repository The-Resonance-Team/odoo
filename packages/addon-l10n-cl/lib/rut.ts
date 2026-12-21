import { ClDataError } from './errors';

/** Result of validating a Chilean RUT (RUN) like stdnum.cl.rut.validate. */
export type RutValidation =
  | { readonly valid: true; readonly compact: string }
  | {
      readonly valid: false;
      readonly reason: 'invalid_length' | 'invalid_format' | 'invalid_checksum';
    };

/**
 * Normalize a RUT: drop spaces and hyphens, uppercase, trim, then an optional
 * leading CL country code. Dots of the dotted display form are dropped too.
 */
export function compactRut(value: string): string {
  let number = value.replace(/[\s-]/g, '').replace(/\./g, '').toUpperCase().trim();
  if (number.startsWith('CL')) number = number.slice(2);
  return number;
}

/**
 * Check digit of a RUT body with the mod-11 algorithm (weights 2..7 from the
 * right); 11 becomes 0 and 10 becomes K.
 */
export function rutCheckDigit(body: string): string {
  let sum = 0;
  const digits = body.split('').reverse();
  for (let i = 0; i < digits.length; i += 1) {
    sum += Number(digits[i]) * (2 + (i % 6));
  }
  const remainder = 11 - (sum % 11);
  if (remainder === 11) return '0';
  if (remainder === 10) return 'K';
  return String(remainder);
}

/**
 * Validate a Chilean RUT like stdnum.cl.rut.validate: the compact form must be
 * 8 or 9 characters, all but the last a digit, and the last the check digit.
 */
export function validateRut(value: string): RutValidation {
  const compact = compactRut(value);
  if (compact.length < 8 || compact.length > 9) {
    return { valid: false, reason: 'invalid_length' };
  }
  const body = compact.slice(0, -1);
  if (!/^[0-9]+$/.test(body)) return { valid: false, reason: 'invalid_format' };
  if (compact.slice(-1) !== rutCheckDigit(body)) {
    return { valid: false, reason: 'invalid_checksum' };
  }
  return { valid: true, compact };
}

/** Boolean form of validateRut (stdnum.is_valid). */
export function isValidRut(value: string): boolean {
  return validateRut(value).valid;
}

/**
 * res_partner.py:34-38 `_format_dotted_vat_cl`: group the body in thousands
 * with dots and append the check digit. Odoo raises IndexError/ValueError on a
 * malformed VAT; this port raises a typed ClDataError instead.
 */
export function formatDottedVatCl(vat: string): string {
  const parts = vat.split('-');
  const body = parts[0];
  const checkDigit = parts[1];
  if (body === undefined || checkDigit === undefined) {
    throw new ClDataError('invalid_vat_format', `invalid_vat_format: ${vat}`);
  }
  if (!/^-?[0-9]+$/.test(body)) {
    throw new ClDataError('invalid_vat_format', `invalid_vat_format: ${vat}`);
  }
  const grouped = String(Number.parseInt(body, 10)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${grouped}-${checkDigit}`;
}
