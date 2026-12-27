// Pure ports of pos_sale_loyalty (Odoo 20, pinned 67611077d3ee).
// Sources:
//   models/sale_order.py  : sale.order.line._get_sale_order_fields
//   models/loyalty_rule.py: loyalty.rule._counts_for_points
//   static/src/overrides/models/loyalty_rule.js
//   static/src/overrides/models/pos_store.js
//   static/src/overrides/pos_store.js
//   static/src/overrides/components/control_buttons/control_buttons.js

import {
  SALE_ORDER_LINE_FIELDS,
  getConvertedQuantityFromSaleOrderLine as baseGetConvertedQuantityFromSaleOrderLine,
} from '@odoo/addon-pos-sale';

/** A record id, matching the addon-pos-loyalty/addon-pos-sale convention. */
export type Id = number | string | bigint;

/** A many2one value: null is Odoo's empty recordset. */
export type MaybeId = Id | null;

/**
 * sale.order.line._get_sale_order_fields (models/sale_order.py): appends
 * `reward_id` so reward lines from a sale order can be identified when the
 * order is settled in POS.
 */
export const SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS = [
  ...SALE_ORDER_LINE_FIELDS,
  'reward_id',
] as const;

/**
 * sale.order.line._get_sale_order_fields (models/sale_order.py): the base
 * pos_sale fields plus `reward_id`.
 */
export function getSaleOrderFields(): string[] {
  return [...SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS];
}

/**
 * loyalty.rule._counts_for_points (models/loyalty_rule.py) and its JS mirror
 * (static/src/overrides/models/loyalty_rule.js): lines settling a sales order
 * already earned their points on the S.O., so they must not earn points again
 * in POS. Delegates to the base pos_loyalty decision (combo children and tips
 * do not count) only when the line has no sale order origin.
 */
export function countsForPoints(line: {
  readonly saleOrderOriginId: MaybeId;
  readonly comboParentId?: MaybeId;
  readonly isTipLine: boolean;
}): boolean {
  return line.saleOrderOriginId == null && !line.comboParentId && !line.isTipLine;
}

/**
 * PosStore.getConvertedQuantityFromSaleOrderline
 * (static/src/overrides/pos_store.js): reward lines (discounts/loyalty rewards
 * applied on the quotation) are brought into the POS order at their full sale
 * order quantity. Non-reward lines keep the base pos_sale conversion
 * (`product_uom_qty - qty_invoiced`).
 */
export function getConvertedQuantityFromSaleOrderLine(
  convertedLine: { readonly product_uom_qty: number; readonly qty_invoiced: number },
  soLine: { readonly rewardId: MaybeId; readonly product_uom_qty: number },
): number {
  if (soLine.rewardId !== null) {
    return soLine.product_uom_qty;
  }
  return baseGetConvertedQuantityFromSaleOrderLine(convertedLine);
}

/**
 * PosStore.updateRewards (static/src/overrides/models/pos_store.js): while a
 * sale order is being settled into the POS order, loyalty reward recomputation
 * is suppressed. The caller skips `updateRewards` when this returns true.
 */
export function shouldSuppressRewardUpdate(isSettlingSaleOrder: boolean): boolean {
  return isSettlingSaleOrder;
}

/**
 * PosStore.settleSO (static/src/overrides/models/pos_store.js): after the sale
 * order is fully settled, loyalty rewards are recomputed once. This returns
 * true to make that post-settle reapplication explicit.
 */
export function shouldReapplyRewardsAfterSettle(): boolean {
  return true;
}

/**
 * ControlButtons.getPotentialRewards
 * (static/src/overrides/components/control_buttons/control_buttons.js): no
 * potential rewards are offered while settling a sale order.
 */
export function getPotentialRewards<T>(
  isSettlingSaleOrder: boolean,
  potentialRewards: readonly T[],
): readonly T[] {
  if (isSettlingSaleOrder) {
    return [];
  }
  return potentialRewards;
}
