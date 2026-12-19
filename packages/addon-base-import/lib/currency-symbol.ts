// Currency symbol stripping used before parsing a number.

const FLOAT_REGEX = /([+-]?[0-9.,]+)/;

/**
 * Port of `_remove_currency_symbol`. Returns the numeric part of the value,
 * or false when the value is not a number, optionally wrapped in a currency
 * symbol. Odoo searches `res.currency` for the symbol; the rewrite takes the
 * predicate that answers whether a symbol exists.
 *
 * Odoo 20 source: addons/base_import/models/base_import.py:1307-1334.
 */
export function removeCurrencySymbol(
  rawValue: string,
  isKnownCurrency: (symbol: string) => boolean = () => false,
): string | false {
  let value = rawValue.trim();
  let negative = false;
  if (value.startsWith('(') && value.endsWith(')')) {
    value = value.slice(1, -1);
    negative = true;
  }
  const splitValue = value.split(FLOAT_REGEX).filter((group) => group);
  if (splitValue.length > 2) return false;
  if (splitValue.length === 1) {
    if (FLOAT_REGEX.test(splitValue[0])) {
      return negative ? '-' + splitValue[0] : splitValue[0];
    }
    return false;
  }
  if (splitValue.length === 0) {
    // Odoo indexes split_value[0] on an empty value and raises IndexError;
    // callers always pass a non-empty value.
    throw new RangeError('cannot remove a currency symbol from an empty value');
  }
  let currencyIndex = 0;
  if (FLOAT_REGEX.test(splitValue[0])) currencyIndex = 1;
  if (isKnownCurrency(splitValue[currencyIndex].trim())) {
    const number = splitValue[(currencyIndex + 1) % 2];
    return negative ? '-' + number : number;
  }
  return false;
}
