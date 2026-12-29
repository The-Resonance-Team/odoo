// Pure port of Odoo's format_amount and the language formatting it uses.
// Source: odoo-old/odoo/tools/misc.py:1608-1628 (format_amount),
//   odoo-old/odoo/addons/base/models/res_lang.py:456-478 (res.lang.format),
//   intersperse/split :500-546.
// The res.currency and res.lang records are plain values here; the caller
// resolves them. Translation is not involved: the formatted number is
// language data, not a translated string.

import { roundCurrency } from '@odoo/pkg-currency';

const NO_BREAK_SPACE = '\u00a0';
const ZERO_WIDTH_NO_BREAK_SPACE = '\u2060';

/** The res.currency fields format_amount reads. */
export interface CurrencyFormat {
  readonly decimalPlaces: number;
  /** res.currency.rounding, in currency units (0.01, 0.05, ...). */
  readonly rounding: number;
  readonly position: 'before' | 'after';
  readonly symbol: string;
}

/** The res.lang fields res.lang.format reads. */
export interface LanguageFormat {
  readonly decimalPoint: string;
  readonly thousandsSeparator: string;
  /** res.lang.grouping parsed from its Python literal, e.g. "[3,3,0]" -> [3, 3, 0]. */
  readonly grouping: readonly number[];
}

export interface FormatAmountValues {
  readonly amount: number;
  readonly currency: CurrencyFormat;
  readonly language: LanguageFormat;
}

/** res_lang.py:516-529: split a string in chunks, 0 repeating the last count. */
function split(value: string, counts: readonly number[]): string[] {
  const result: string[] = [];
  let rest = value;
  let savedCount = rest.length;
  for (const count of counts) {
    if (!rest) break;
    if (count === -1) break;
    if (count === 0) {
      while (rest) {
        result.push(rest.slice(0, savedCount));
        rest = rest.slice(savedCount);
      }
      break;
    }
    result.push(rest.slice(0, count));
    rest = rest.slice(count);
    savedCount = count;
  }
  if (rest) result.push(rest);
  return result;
}

/** res_lang.py:534-546: insert a separator into the digits of a string. */
function intersperse(value: string, counts: readonly number[], separator: string): string {
  const match = /^([^0-9]*)([^ ]*)([\s\S]*)$/.exec(value);
  const left = match?.[1] ?? '';
  const digits = match?.[2] ?? '';
  const right = match?.[3] ?? '';
  const reversedDigits = [...digits].reverse().join('');
  const splits = split(reversedDigits, counts).map((part) => [...part].reverse().join(''));
  return left + splits.reverse().join(separator) + right;
}

/**
 * `format_amount(env, amount, currency)` with the default arguments:
 * `currency.round(amount)` formatted with the currency's decimal places,
 * grouped by the language, then surrounded by the currency symbol and a
 * no-break space (also when the symbol is empty). Spaces become no-break
 * spaces and a minus sign gains a zero-width no-break space, as in Odoo.
 *
 * Known difference: Python's `%f` formatting and JavaScript's `toFixed`
 * both round the binary double, but break exact ties differently. A currency
 * rounds to its displayed precision first, so a tie remains only for an
 * inconsistent input (e.g. zero decimal places with a 0.01 rounding).
 */
export function formatAmount(values: FormatAmountValues): string {
  const { amount, currency, language } = values;
  const formattedAmount = roundCurrency(amount, currency.rounding).toFixed(currency.decimalPlaces);
  const [integerPart = '', ...decimals] = formattedAmount.split('.');
  const grouped = intersperse(integerPart, language.grouping, language.thousandsSeparator);
  const number = decimals.length > 0 ? [grouped, ...decimals].join(language.decimalPoint) : grouped;
  const text = number
    .replaceAll(' ', NO_BREAK_SPACE)
    .replaceAll('-', `-${ZERO_WIDTH_NO_BREAK_SPACE}`);
  if (currency.position === 'before') return `${currency.symbol}${NO_BREAK_SPACE}${text}`;
  return `${text}${NO_BREAK_SPACE}${currency.symbol}`;
}
