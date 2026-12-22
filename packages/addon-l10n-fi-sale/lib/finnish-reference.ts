// Finnish payment reference arithmetic, ported from Odoo 20
// l10n_fi_sale/models/sale.py. The same algorithm also lives in
// l10n_fi/models/account_move.py; this package ports only the sale addon.

/**
 * Error raised where Odoo raises `UserError` (or Python's `ValueError` for a
 * non-numeric check-digit base). The message is the English source string;
 * Odoo translates it with `_()`.
 */
export class FinnishReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FinnishReferenceError';
  }
}

/** English source of Odoo's `UserError` message (sale.py:21). */
export const REFERENCE_REQUIRES_DIGITS = 'Reference must contain numeric characters';

const WEIGHTS = [7, 3, 1] as const;

/**
 * Ports `SaleOrder.number2numeric` (l10n_fi_sale/models/sale.py:17-29).
 *
 * Keeps only digits, then forces the base number to 3..19 characters: a
 * shorter number is right-aligned behind `11` (`('11' + n)[-3:]`), a longer one
 * is cut at 19. An empty result raises the same `UserError` as Odoo; the
 * Python `is False` branch is unreachable because `re.sub` always returns a
 * string. Odoo's `\D` is Unicode-aware; this port keeps ASCII digits only.
 */
export function number2numeric(number: string): string {
  const digits = number.replace(/[^0-9]/g, '');
  if (digits === '') {
    throw new FinnishReferenceError(REFERENCE_REQUIRES_DIGITS);
  }
  if (digits.length < 3) {
    return ('11' + digits).slice(-3);
  }
  if (digits.length > 19) {
    return digits.slice(0, 19);
  }
  return digits;
}

/**
 * Ports `SaleOrder.get_finnish_check_digit`
 * (l10n_fi_sale/models/sale.py:31-38).
 *
 * Multiplies the digits from the end with the repeating weights 7, 3, 1,
 * sums the products and returns the distance to the next decade as one
 * character (a multiple of ten gives `'0'`). Odoo's Python `int(val)` raises
 * `ValueError` on a non-digit; this port raises `FinnishReferenceError`.
 */
export function finnishCheckDigit(baseNumber: string): string {
  let total = 0;
  for (let index = 0; index < baseNumber.length; index += 1) {
    const char = baseNumber[baseNumber.length - 1 - index];
    if (char < '0' || char > '9') {
      throw new FinnishReferenceError('Check digit base must contain numeric characters');
    }
    total += WEIGHTS[index % WEIGHTS.length] * Number(char);
  }
  return String((10 - (total % 10)) % 10);
}

/**
 * Ports `SaleOrder.compute_payment_reference_finnish`
 * (l10n_fi_sale/models/sale.py:40-46): the normalized base number followed by
 * its Finnish check digit.
 */
export function paymentReferenceFinnish(number: string): string {
  const baseNumber = number2numeric(number);
  return baseNumber + finnishCheckDigit(baseNumber);
}
