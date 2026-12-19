// Pure ports of delivery.price.rule computes.
// Source: odoo-old/addons/delivery/models/delivery_price_rule.py (pinned
// 67611077d3ee):
//   VARIABLE_SELECTION  :6-13
//   _compute_name       :20-54
//   _compute_variable_unit :81-97
// Currency records, the carrier recordset and translations stay in the caller.

import { formatPythonFloat2 } from './python-format';

/** VARIABLE_SELECTION (:6-13): the variable and variable_factor choices. */
export const VARIABLE_SELECTION = [
  { value: 'weight', label: 'Weight' },
  { value: 'volume', label: 'Volume' },
  { value: 'wv', label: 'Weight * Volume' },
  { value: 'price', label: 'Price' },
  { value: 'quantity', label: 'Quantity' },
] as const;

/**
 * _compute_name (:20-54): "if <variable> <operator> <max:%.2f> <unit> then"
 * followed by the pricing clause. `formatAmount` is Odoo's currency-aware
 * format_amount, used when the rule has a currency; otherwise the plain
 * Python %.2f format is kept.
 */
export function computePriceRuleName(input: {
  readonly variable: string;
  readonly operator: string;
  readonly maxValue: number;
  readonly variableUnit?: string | false | null;
  readonly hasCurrency: boolean;
  readonly listBasePrice: number;
  readonly listPrice: number;
  readonly variableFactor: string;
  readonly formatAmount?: (amount: number) => string;
}): string {
  let name = `if ${input.variable} ${input.operator} ${formatPythonFloat2(input.maxValue)} ${input.variableUnit || ''} then`;
  const basePrice = input.hasCurrency
    ? (input.formatAmount ?? ((amount: number) => String(amount)))(input.listBasePrice)
    : formatPythonFloat2(input.listBasePrice);
  const price = input.hasCurrency
    ? (input.formatAmount ?? ((amount: number) => String(amount)))(input.listPrice)
    : formatPythonFloat2(input.listPrice);
  // Python truthiness of a float: only 0.0 is falsy.
  const hasBasePrice = input.listBasePrice !== 0;
  const hasPrice = input.listPrice !== 0;
  if (hasBasePrice && !hasPrice) {
    name = `${name} fixed price ${basePrice}`;
  } else if (hasPrice && !hasBasePrice) {
    name = `${name} ${price} times ${input.variableFactor}`;
  } else {
    name = `${name} fixed price ${basePrice} plus ${price} times ${input.variableFactor}`;
  }
  return name;
}

/**
 * _compute_variable_unit (:81-97): the unit shown for the rule variable.
 * `price` uses the currency symbol, then its name, then the empty string;
 * an unrecognized variable is Odoo's False (null here).
 */
export function computeVariableUnit(input: {
  readonly variable: string;
  readonly weightUomName: string;
  readonly volumeUomName: string;
  readonly currencySymbol?: string | false | null;
  readonly currencyName?: string | false | null;
}): string | null {
  switch (input.variable) {
    case 'weight':
      return input.weightUomName;
    case 'volume':
      return input.volumeUomName;
    case 'wv':
      return `${input.weightUomName} * ${input.volumeUomName}`;
    case 'price':
      return input.currencySymbol || input.currencyName || '';
    default:
      return null;
  }
}
