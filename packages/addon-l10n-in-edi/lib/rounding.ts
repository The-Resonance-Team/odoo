// Pure port of the l10n_in rounding and HSN helpers the Indian e-invoice
// reads. Sources: odoo-old/addons/l10n_in/models/account_invoice.py:559-580 and
// odoo-old/odoo/tools/float_utils.py:369-405 (Odoo 20 @ 67611077d3ee).
import { floatRound } from '@odoo/pkg-currency/float-round';

/**
 * `_l10n_in_extract_digits` (account_invoice.py:559-563): every run of digits,
 * concatenated; '' for an empty value.
 *
 * The regex is ASCII `\d`; Python's `\d` also matches non-ASCII decimal
 * digits, which HSN and GST codes never contain.
 */
export function extractDigits(value: string | null | undefined): string {
  if (!value) return '';
  return (value.match(/\d+/g) ?? []).join('');
}

/**
 * `_l10n_in_is_service_hsn` (account_invoice.py:570-572): the extracted digits
 * start with '99'.
 */
export function isServiceHsn(hsnCode: string | null | undefined): boolean {
  return extractDigits(hsnCode).startsWith('99');
}

/**
 * `_l10n_in_round_value` (account_invoice.py:574-580), which is
 * `json_float_round` (float_utils.py:369-405): HALF-UP rounding at the given
 * digits, then re-read the fixed representation so the result is the float
 * JSON would print. `floatRound` is the repo's port of `float_round`.
 */
export function roundValue(amount: number, precisionDigits = 2): number {
  const rounded = floatRound(amount, { precisionDigits });
  return Number.parseFloat(rounded.toFixed(precisionDigits));
}
