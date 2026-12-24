// Pure port of lunch.topping (addons/lunch/models/lunch_topping.py,
// pinned 67611077d3ee): the display name only. Records and currency records
// stay with the caller.

import { type CurrencyFormat, formatCurrency } from './format';

/** _compute_display_name: 'name price' with the price formatted in the currency. */
export function computeToppingDisplayName(values: {
  readonly name: string;
  readonly price: number;
  readonly currency: CurrencyFormat;
}): string {
  return `${values.name} ${formatCurrency(values.price, values.currency)}`;
}
