// Pure port of the website_sale_stock warehouse compute of sale.order.
// Source: odoo-old/addons/website_sale_stock/models/sale_order.py (pinned
// 67611077d3ee):13-24. The sale_stock compute it delegates to is reused from
// @odoo/addon-sale-stock.

import { computeWarehouseId } from '@odoo/addon-sale-stock';

export interface WebsiteOrderWarehouseInput {
  readonly websiteId: bigint | null;
  readonly state: string;
  /** True for a record without ids. */
  readonly isNew: boolean;
  readonly currentWarehouseId: bigint | null;
  readonly websiteWarehouseId: bigint | null;
  /** ir.default for sale.order.warehouse_id. */
  readonly defaultWarehouseId: bigint | null;
  /** order.user_id._get_default_warehouse_id(). */
  readonly orderUserDefaultWarehouseId: bigint | null;
  /** env.user._get_default_warehouse_id(). */
  readonly currentUserDefaultWarehouseId: bigint | null;
}

/**
 * _compute_warehouse_id (sale_order.py:13-24): only a website order (with a
 * website and draft/sent or new) is filtered out of the normal compute. Such
 * an order takes the website warehouse when set, otherwise the sale_stock
 * compute (model default, then the order user's default), and finally the
 * current user's default when still empty. Other orders keep the sale_stock
 * result, which leaves a confirmed order's manual warehouse untouched.
 */
export function computeWebsiteOrderWarehouseId(input: WebsiteOrderWarehouseInput): bigint | null {
  const isWebsiteOrder =
    input.websiteId !== null && (input.state === 'draft' || input.state === 'sent' || input.isNew);
  const superResult = computeWarehouseId({
    state: input.state,
    isNew: input.isNew,
    defaultWarehouseId: input.defaultWarehouseId,
    userDefaultWarehouseId: input.orderUserDefaultWarehouseId,
  });
  const superWarehouseId = superResult.assigned
    ? superResult.warehouseId
    : input.currentWarehouseId;
  if (!isWebsiteOrder) return superWarehouseId;
  const warehouseId = input.websiteWarehouseId ?? superWarehouseId;
  return warehouseId ?? input.currentUserDefaultWarehouseId;
}
