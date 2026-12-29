// The stock.landed.cost split methods.
// Source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (pinned 67611077d3ee), SPLIT_METHOD at lines 10-16.

/** `SPLIT_METHOD` (:10-16), in declaration order. */
export const SPLIT_METHODS = [
  { value: 'equal', label: 'Equal' },
  { value: 'by_quantity', label: 'By Quantity' },
  { value: 'by_current_cost_price', label: 'By Current Cost' },
  { value: 'by_weight', label: 'By Weight' },
  { value: 'by_volume', label: 'By Volume' },
] as const;

export type SplitMethod = (typeof SPLIT_METHODS)[number]['value'];

/** The selection keys as a plain list, for domains and validation. */
export const SPLIT_METHOD_VALUES: readonly SplitMethod[] = SPLIT_METHODS.map(
  (method) => method.value,
);

export function isSplitMethod(value: string): value is SplitMethod {
  return SPLIT_METHODS.some((method) => method.value === value);
}
