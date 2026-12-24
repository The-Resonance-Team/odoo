// Number formatting shared by the lunch display-name ports.
// Source: odoo-old/odoo/tools/misc.py formatLang (currency branch) and
// res.currency fields. The language's grouping and decimal separators are a
// localization boundary: this port uses a plain decimal point and no
// grouping, and keeps Odoo's non-breaking space before the symbol.

import { floatRound, type RoundingMethod } from './numbers';

export interface CurrencyFormat {
  readonly symbol: string;
  readonly position: 'before' | 'after';
  readonly decimalPlaces?: number;
}

/**
 * formatLang(value, currency_obj=currency): HALF-EVEN rounded to the currency
 * decimals by default, symbol on the configured side, separated by a
 * non-breaking space.
 */
export function formatCurrency(
  value: number,
  currency: CurrencyFormat,
  roundingMethod: RoundingMethod = 'HALF-EVEN',
): string {
  const digits = currency.decimalPlaces ?? 2;
  const formatted = floatRound(value, digits, roundingMethod).toFixed(digits);
  if (!currency.symbol) return formatted;
  const argument = `${formatted}\u00a0${currency.symbol}`;
  return currency.position === 'after' ? argument : `${currency.symbol}\u00a0${formatted}`;
}
