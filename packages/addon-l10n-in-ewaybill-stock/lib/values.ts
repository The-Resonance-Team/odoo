// Pure ports of the l10n_in value helpers the stock e-waybill reads.
// Sources: odoo-old/addons/l10n_in/models/account_invoice.py:559-580 and
// odoo-old/odoo/tools/float_utils.py:369-405 (Odoo 20 @ 67611077d3ee).
import { floatRound } from '@odoo/pkg-currency/float-round';

/**
 * `_l10n_in_extract_digits` (account_invoice.py:559-563): every run of digits,
 * concatenated; '' for an empty value.
 */
export function extractDigits(value: string | null | undefined): string {
  if (!value) return '';
  return (value.match(/\d+/g) ?? []).join('');
}

/**
 * `_l10n_in_round_value` (account_invoice.py:574-580), i.e. `json_float_round`
 * (float_utils.py:369-405): HALF-UP rounding at `precisionDigits`, then the
 * fixed representation read back as a float, so the value serializes cleanly.
 */
export function l10nInRoundValue(amount: number, precisionDigits = 2): number {
  const rounded = floatRound(amount, { precisionDigits });
  return Number.parseFloat(rounded.toFixed(precisionDigits));
}

/**
 * Python's `text[:limit]` slices code points, not UTF-16 units. Used for the
 * 100-character truncations in l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:223-225.
 */
export function truncateCodePoints(value: string, limit: number): string {
  return [...value].slice(0, limit).join('');
}
