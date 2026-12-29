// Pure port of lunch.cashmove and lunch.cashmove.report display/amount
// helpers (addons/lunch/models/lunch_cashmove.py and
// addons/lunch/report/lunch_cashmove_report.py, pinned 67611077d3ee).
// Wallet records and the SQL view stay with the caller.

import { floatRound, sumNumbers } from './numbers';

export const CASHMOVE_DISPLAY_LABEL = 'Lunch Cashmove';

/** _compute_display_name: 'Lunch Cashmove #id', or '#_' for a new record. */
export function computeCashmoveDisplayName(id: number | null): string {
  return `${CASHMOVE_DISPLAY_LABEL} #${id ?? '_'}`;
}

/**
 * get_wallet_balance: the report amounts summed and rounded to 2 digits, plus
 * the company's minimum threshold when include_config is on.
 */
export function computeWalletBalance(values: {
  readonly amounts: readonly number[];
  readonly minimumThreshold?: number;
  readonly includeConfig?: boolean;
}): number {
  const result = floatRound(sumNumbers(values.amounts), 2);
  return values.includeConfig === false ? result : result + (values.minimumThreshold ?? 0);
}

/** The amount a report row contributes: a cashmove credit or a negative order price. */
export function computeCashmoveReportAmount(values: {
  readonly kind: 'cashmove' | 'order';
  readonly amount: number;
}): number {
  return values.kind === 'order' ? -values.amount : values.amount;
}

/** The order row description of the cashmove report SQL view. */
export function computeCashmoveReportOrderDescription(values: {
  readonly quantity: number;
  readonly productName: string;
  readonly displayToppings: string;
}): string {
  return `Order: ${values.quantity} x ${values.productName} ${values.displayToppings}`;
}

/** The view keeps only these order states, and only active orders. */
export function isCashmoveReportOrder(values: {
  readonly state: string;
  readonly active: boolean;
}): boolean {
  return values.active && ['ordered', 'sent', 'confirmed'].includes(values.state);
}
