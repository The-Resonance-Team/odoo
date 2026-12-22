// FatturaPA XML export formatters.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py:2248-2322
// (_l10n_it_edi_get_formatters). The helpers are pure string/number
// conversions; the QWeb template that consumes them is out of scope.
// float_repr comes from @odoo/pkg-tax, float_is_zero from @odoo/pkg-currency.

import { floatIsZero } from '@odoo/pkg-currency/float-round';
import { floatRepr } from '@odoo/pkg-tax';

import { formatFixed, pythonFloatStr } from './py-format';

/** format_alphanumeric (:2250-2258): latin-1 with '?' replacements, then truncate. */
export function formatAlphanumeric(
  text: string | false | null | undefined,
  maxlen?: number | null,
): string | false {
  if (!text) return false;
  let value = '';
  for (const char of text) {
    value += char.codePointAt(0)! <= 0xff ? char : '?';
  }
  if (maxlen && maxlen > 0) {
    value = value.slice(0, maxlen);
  } else if (maxlen && maxlen < 0) {
    value = value.slice(maxlen);
  }
  return value;
}

/** format_date (:2260-2263): the Italian standard date, today when absent. */
export function formatDate(date?: Date | null, now?: Date): string {
  const value = date || now || new Date();
  const year = value.getFullYear().toString().padStart(4, '0');
  const month = (value.getMonth() + 1).toString().padStart(2, '0');
  const day = value.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** format_monetary (:2265-2267): float_repr with at most two decimals. */
export function formatMonetary(number: number, currencyDecimalPlaces: number): string {
  return floatRepr(number, Math.min(2, currencyDecimalPlaces));
}

/** format_float (:2269-2274): null/False stay null, -0.0 becomes 0.0. */
export function formatFloat(
  amount: number | false | null | undefined,
  precision: number,
): string | null {
  if (amount === null || amount === undefined || amount === false) return null;
  const value = floatIsZero(amount, { precisionDigits: precision }) ? 0.0 : amount;
  return formatFixed(value, precision);
}

/** format_numbers (:2276-2284): between 2 and 8 decimals, '' .'' always kept. */
export function formatNumbers(number: number): string {
  const parts = pythonFloatStr(number).split('.');
  if (parts.length === 1) return formatFixed(number, 2);
  const cents = parts[1];
  if (cents.length > 8) return formatFixed(number, 8);
  return floatRepr(number, Math.max(2, cents.length));
}

/** format_numbers_two (:2286-2288): exactly two decimals. */
export function formatNumbersTwo(number: number): string {
  return formatFixed(number, 2);
}

/** format_phone (:2290-2296): strip separators, only 5 to 12 characters survive. */
export function formatPhone(number: string | false | null | undefined): string | false {
  if (!number) return false;
  const cleaned = number.replace(/[ /.]/g, '');
  if (cleaned.length > 4 && cleaned.length < 13) return formatAlphanumeric(cleaned);
  return false;
}

/** format_address (:2298-2303): street and street2 joined, truncated to 60. */
export function formatAddress(
  street: string | false | null | undefined,
  street2: string | false | null | undefined,
  maxlen = 60,
): string | false {
  let first = street || '';
  const second = street2 || '';
  if (first && first.length >= maxlen) {
    return formatAlphanumeric(first, maxlen);
  }
  const separator = first && second ? ' ' : '';
  return formatAlphanumeric(`${first}${separator}${second}`, maxlen);
}

/** format_uom (:2305-2310): unicode NFKC normalization then truncation. */
export function formatUom(
  uom: string | false | null | undefined,
  maxlen?: number | null,
): string | false {
  if (!uom) return false;
  return formatAlphanumeric(uom.normalize('NFKC'), maxlen);
}

/** The formatter dict Odoo passes to the QWeb templates (:2312-2321). */
export interface ItEdiFormatters {
  readonly formatDate: typeof formatDate;
  readonly formatFloat: typeof formatFloat;
  readonly formatMonetary: typeof formatMonetary;
  readonly formatNumbers: typeof formatNumbers;
  readonly formatNumbersTwo: typeof formatNumbersTwo;
  readonly formatPhone: typeof formatPhone;
  readonly formatAlphanumeric: typeof formatAlphanumeric;
  readonly formatAddress: typeof formatAddress;
  readonly formatUom: typeof formatUom;
}

export function getFormatters(): ItEdiFormatters {
  return {
    formatDate,
    formatFloat,
    formatMonetary,
    formatNumbers,
    formatNumbersTwo,
    formatPhone,
    formatAlphanumeric,
    formatAddress,
    formatUom,
  };
}
