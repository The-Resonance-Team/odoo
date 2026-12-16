// Pure ports of Odoo 20 purchase_stock stock.picking computes, searches and
// return preparation.
// Source: odoo-old/addons/purchase_stock/models/stock.py
//   _compute_effective_date      :21-26
//   _compute_date_order          :28-31
//   _search_days_to_arrive       :33-35
//   _search_delay_pass           :37-40
//   _create_return               :42-46
//   _prepare_return_move_default_values :48-52
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. A domain is returned as plain field/operator/value tuples.

import type { PickingState } from '@odoo/addon-stock';

export interface DaysToArriveInput {
  readonly state: PickingState;
  readonly locationDestUsage: string;
  readonly dateDone: Date | null;
}

/**
 * _compute_effective_date (stock.py:21-26): a done receipt that does not
 * return to a supplier arrives at its completion date.
 */
export function computeDaysToArrive(input: DaysToArriveInput): Date | null {
  if (input.state === 'done' && input.locationDestUsage !== 'supplier' && input.dateDone) {
    return input.dateDone;
  }
  return null;
}

/**
 * _compute_date_order (stock.py:28-31): the delay reference is the purchase
 * order date, or now when the picking is not linked to one.
 */
export function computeDelayPass(input: {
  readonly purchaseDateOrder: Date | null;
  readonly now: Date;
}): Date {
  return input.purchaseDateOrder ?? input.now;
}

export interface SearchCondition {
  readonly field: string;
  readonly operator: string;
  readonly value: unknown;
}

/** _search_days_to_arrive (stock.py:33-35): the arrival date is the done date. */
export function mapDaysToArriveSearch(operator: string, value: unknown): SearchCondition {
  return { field: 'date_done', operator, value };
}

const NEGATIVE_OPERATORS = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

/**
 * _search_delay_pass (stock.py:37-40): the delay reference is the purchase
 * order date; a negative operator is not implemented (null).
 */
export function mapDelayPassSearch(operator: string, value: unknown): SearchCondition | null {
  if (NEGATIVE_OPERATORS.has(operator)) return null;
  return { field: 'purchase_id.date_order', operator, value };
}

/**
 * _create_return (stock.py:42-46): a return picking takes the partner of its
 * moves when they all share a single one.
 */
export function propagateReturnPartner(input: {
  readonly pickingPartnerId: bigint | null;
  readonly movePartnerIds: readonly (bigint | null)[];
}): bigint | null {
  const partners = [...new Set(input.movePartnerIds.filter((id): id is bigint => id !== null))];
  if (partners.length === 1 && input.pickingPartnerId !== partners[0]) return partners[0];
  return input.pickingPartnerId;
}

export interface ReturnMoveValuesInput {
  readonly locationUsage: string;
  /** move_id.purchase_line_id, from the chain when returning to a supplier. */
  readonly chainPurchaseLineId: bigint | null;
  /** move_id.picking_id.partner_id, from the chain. */
  readonly chainPartnerId: bigint | null;
  readonly currentPurchaseLineId: bigint | null;
  readonly currentPartnerId: bigint | null;
}

/**
 * _prepare_return_move_default_values (stock.py:48-52): a return from a
 * supplier copies the purchase line and partner found up the move chain.
 */
export function prepareReturnMoveValues(input: ReturnMoveValuesInput): {
  readonly purchaseLineId: bigint | null;
  readonly partnerId: bigint | null;
} {
  if (input.locationUsage === 'supplier') {
    return { purchaseLineId: input.chainPurchaseLineId, partnerId: input.chainPartnerId };
  }
  return { purchaseLineId: input.currentPurchaseLineId, partnerId: input.currentPartnerId };
}
