// KID (customer identification) payment references of l10n_no.
// Source: odoo-old/addons/l10n_no/models/account_move.py:11-29.

/** Thrown when a KID input is not the digits the Odoo code assumes. */
export class NorwayKidError extends Error {
  readonly code = 'not_digits';

  constructor(message: string) {
    super(message);
    this.name = 'NorwayKidError';
  }
}

function assertDigits(value: string): void {
  if (!/^[0-9]*$/.test(value)) {
    throw new NorwayKidError(`not_digits: ${value}`);
  }
}

/**
 * Luhn (mod 10) check digit, as stdnum.luhn.calc_check_digit used by Odoo:
 * append it to `number` and the whole string has a Luhn checksum of zero.
 */
export function luhnCheckDigit(number: string): string {
  assertDigits(number);
  let sum = 0;
  let double = true;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return String((10 - (sum % 10)) % 10);
}

/** True when `value` carries a valid Luhn check digit (stdnum.luhn.is_valid). */
export function luhnIsValid(value: string): boolean {
  if (!/^[0-9]+$/.test(value)) return false;
  const body = value.slice(0, -1);
  return luhnCheckDigit(body) === value.slice(-1);
}

/**
 * _get_kid_number (account_move.py:25-29): the digits of the move name,
 * zero-padded to 7 and cut to the last 7, after the last 7 digits of the
 * zero-padded partner id, plus the Luhn check digit. Both
 * _get_invoice_reference_no_invoice (:11-16) and
 * _get_invoice_reference_no_partner (:18-23) return exactly this value, so
 * the journal's invoice_reference_type does not change the result.
 *
 * Python's str.isdigit accepts any Unicode decimal digit; this port keeps
 * ASCII 0-9 (documented gap: non-ASCII digits are dropped).
 */
export function kidReference(
  partnerId: number | bigint | string,
  invoiceName: string | null | undefined,
): string {
  const invoiceDigits = [...(invoiceName ?? '')]
    .filter((char) => char >= '0' && char <= '9')
    .join('');
  const invoicePart = invoiceDigits.padStart(7, '0').slice(-7);
  const partnerPart = String(partnerId).padStart(7, '0').slice(-7);
  const reference = partnerPart + invoicePart;
  return reference + luhnCheckDigit(reference);
}
