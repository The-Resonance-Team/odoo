// Pure port of the numeric and NAV request formatting of Odoo 20 l10n_hu_edi.
// Source: odoo-old/addons/l10n_hu_edi/models/l10n_hu_edi_connection.py
//   format_bool     :31-32
//   format_timestamp:35-36
// and the QWeb value rendering in
// odoo-old/addons/l10n_hu_edi/data/template_invoice.xml.

import { floatRound } from '@odoo/pkg-currency/float-round';

/** A currency's rounding inputs: Odoo `res.currency.rounding` and `decimal_places`. */
export interface CurrencyLike {
  readonly decimalPlaces: number;
  readonly rounding?: number;
}

/** Odoo `res.currency.rounding`: the smallest representable amount. */
export function currencyRounding(currency: CurrencyLike): number {
  return currency.rounding ?? 10 ** -currency.decimalPlaces;
}

/**
 * format_bool (l10n_hu_edi_connection.py:31-32): XML booleans are lower-case
 * `true`/`false`.
 */
export function formatBool(value: unknown): string {
  return value ? 'true' : 'false';
}

/**
 * format_timestamp (l10n_hu_edi_connection.py:35-36): UTC
 * `YYYY-MM-DDTHH:MM:SS.mmmZ`, microseconds truncated to milliseconds.
 */
export function formatTimestamp(value: Date): string {
  const iso = value.toISOString(); // 2024-01-25T15:28:53.123Z
  return iso.slice(0, 23) + 'Z';
}

/**
 * `res.currency.round` (odoo/addons/base/models/res_currency.py): HALF-UP
 * rounding to the currency rounding. Delegates to the shared float_round port.
 */
export function currencyRound(currency: CurrencyLike, value: number): number {
  return floatRound(value, { precisionRounding: currencyRounding(currency) });
}

/**
 * QWeb `t-out` of a float renders Python's `str(float)`: an integral value
 * keeps its trailing `.0` (template_invoice.xml renders `quantity` this way).
 * Ordinary magnitudes match Python's shortest repr; very large/small
 * exponents use JavaScript's formatting and are a documented gap.
 */
export function pythonFloatStr(value: number): string {
  if (Object.is(value, -0)) return '-0.0';
  // Python switches to exponent notation at 1e16; below that an integral
  // float keeps its trailing '.0'.
  if (Number.isInteger(value) && Math.abs(value) < 1e16) return `${value}.0`;
  return String(value);
}

/**
 * odoo.tools.groupby: groups *consecutive* items by key, keeping the input
 * order (used for the VAT summary at account_move.py:1011-1022). Equal keys
 * that are not adjacent become separate groups, exactly as in Odoo.
 */
export function groupByConsecutive<T, K>(
  items: readonly T[],
  key: (item: T) => K,
): Array<[K, T[]]> {
  const groups: Array<[K, T[]]> = [];
  for (const item of items) {
    const itemKey = key(item);
    const last = groups[groups.length - 1];
    if (last && Object.is(last[0], itemKey)) {
      last[1].push(item);
    } else {
      groups.push([itemKey, [item]]);
    }
  }
  return groups;
}
