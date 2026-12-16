// Pure ports of Odoo 20 purchase_stock product and supplier behavior.
// Source: odoo-old/addons/purchase_stock/models/product.py
//   _get_quantity_in_progress   :164-185
//   _compute_last_purchase_date :263-279
//   _compute_show_set_supplier_button :281-290
//   _compute_display_name       :292-299
//   _get_seller_info_display_name :301-305
//   action_set_supplier         :307-336
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface LocationRef {
  readonly id: bigint;
  readonly warehouseId: bigint | null;
}

export interface PoLineGroup {
  readonly productId: bigint;
  /** order_line.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly orderpointLocation: LocationRef | null;
  readonly forecastedLocation: LocationRef | null;
  readonly pickingTypeDestLocation: LocationRef;
  /** product.uom_id. */
  readonly productUom: UnitOfMeasure;
  readonly productQtySum: number;
}

/**
 * _get_quantity_in_progress (product.py:164-185): each purchase line group adds
 * its quantity, converted to the product UoM without rounding, to the
 * reordering rule location or the forecast location or the operation type
 * destination, and to that location's warehouse.
 */
export function accumulatePurchaseLineQuantityInProgress(input: {
  readonly currentByProductLocation: ReadonlyMap<bigint, ReadonlyMap<bigint, number>>;
  readonly currentByProductWarehouse: ReadonlyMap<bigint, ReadonlyMap<bigint, number>>;
  readonly groups: readonly PoLineGroup[];
}): {
  readonly byProductLocation: Map<bigint, Map<bigint, number>>;
  readonly byProductWarehouse: Map<bigint, Map<bigint, number>>;
} {
  const byProductLocation = new Map<bigint, Map<bigint, number>>();
  for (const [productId, locations] of input.currentByProductLocation) {
    byProductLocation.set(productId, new Map(locations));
  }
  const byProductWarehouse = new Map<bigint, Map<bigint, number>>();
  for (const [productId, warehouses] of input.currentByProductWarehouse) {
    byProductWarehouse.set(productId, new Map(warehouses));
  }
  const add = (
    map: Map<bigint, Map<bigint, number>>,
    productId: bigint,
    key: bigint | null,
    qty: number,
  ): void => {
    if (key === null) return;
    const inner = map.get(productId) ?? new Map<bigint, number>();
    inner.set(key, (inner.get(key) ?? 0) + qty);
    map.set(productId, inner);
  };
  for (const group of input.groups) {
    const location =
      group.orderpointLocation ?? group.forecastedLocation ?? group.pickingTypeDestLocation;
    const qty = computeQuantity(group.uom, group.productQtySum, group.productUom, { round: false });
    add(byProductLocation, group.productId, location.id, qty);
    add(byProductWarehouse, group.productId, location.warehouseId, qty);
  }
  return { byProductLocation, byProductWarehouse };
}

export interface PurchaseHistoryLine {
  readonly partnerId: bigint;
  readonly dateOrder: Date;
  readonly productIds: readonly bigint[];
}

/**
 * _compute_last_purchase_date (product.py:263-279): the date of the most
 * recent confirmed purchase of one of the template's variants from the
 * supplier's partner, or null. Purchases are searched by descending order date.
 */
export function computeLastPurchaseDate(input: {
  readonly supplierPartnerId: bigint;
  readonly templateVariantIds: readonly bigint[];
  readonly purchases: readonly PurchaseHistoryLine[];
}): Date | null {
  for (const purchase of input.purchases) {
    if (purchase.partnerId !== input.supplierPartnerId) continue;
    if (!purchase.productIds.some((id) => input.templateVariantIds.includes(id))) continue;
    return purchase.dateOrder;
  }
  return null;
}

/**
 * _compute_show_set_supplier_button (product.py:281-290): the button is
 * hidden on the supplier already chosen by the orderpoint in context.
 */
export function computeShowSetSupplierButton(input: {
  readonly orderpointSupplierId: bigint | null;
  readonly supplierId: bigint;
}): boolean {
  return input.orderpointSupplierId === null || input.supplierId !== input.orderpointSupplierId;
}

/**
 * _compute_display_name (product.py:292-299): by default a supplier is shown
 * as "partner (min qty uom - price)"; the simplified-name context keeps the
 * generic display name.
 */
export function computeSupplierDisplayName(input: {
  readonly useSimplifiedSupplierName: boolean;
  readonly currentDisplayName: string;
  readonly partnerDisplayName: string;
  readonly minQty: number;
  readonly uomName: string;
  readonly formattedPrice: string;
}): string {
  if (input.useSimplifiedSupplierName) return input.currentDisplayName;
  return `${input.partnerDisplayName} (${input.minQty} ${input.uomName} - ${input.formattedPrice})`;
}

export interface SellerInfo {
  readonly partnerDisplayName: string;
  readonly minQty: number;
  readonly uomName: string;
  readonly price: number;
}

/**
 * _get_seller_info_display_name (product.py:301-305): the same label for a
 * seller information dict, empty when there is none.
 */
export function formatSellerInfoDisplayName(
  sellerInfo: SellerInfo | null,
  formatPrice: (price: number) => string,
): string {
  if (!sellerInfo) return '';
  return `${sellerInfo.partnerDisplayName} (${sellerInfo.minQty} ${sellerInfo.uomName} - ${formatPrice(sellerInfo.price)})`;
}

export interface SetSupplierInput {
  readonly orderpointSupplierId: bigint | null;
  readonly supplierId: bigint;
  /** orderpoint.route_id.rule_ids actions. */
  readonly orderpointRuleActions: readonly string[];
  /** stock.rule search(action buy, company in [orderpoint company, false]), first route. */
  readonly defaultBuyRouteId: bigint | null;
  readonly supplierMinQty: number;
  readonly orderpointProductUom: UnitOfMeasure;
  readonly supplierUom: UnitOfMeasure;
  readonly qtyToOrder: number;
  readonly digits: number;
  /** product.replenish id from context, if any. */
  readonly replenishId: bigint | null;
}

export interface SetSupplierPlan {
  readonly routeId: bigint | null;
  readonly supplierId: bigint;
  readonly qtyToOrder: number;
  readonly openReplenishId: bigint | null;
}

/**
 * action_set_supplier (product.py:307-336), values part: the supplier becomes
 * the orderpoint's, a buy route is set when the orderpoint has none, and the
 * quantity to order is raised to the supplier minimum. With a replenish wizard
 * in context the plan opens it instead of the replenishment info.
 */
export function planSetSupplier(input: SetSupplierInput): SetSupplierPlan {
  const hasBuyRule = input.orderpointRuleActions.includes('buy');
  const routeId = hasBuyRule ? null : input.defaultBuyRouteId;
  const supplierMinQty = computeQuantity(
    input.supplierUom,
    input.supplierMinQty,
    input.orderpointProductUom,
    {
      digits: input.digits,
    },
  );
  return {
    routeId,
    supplierId: input.supplierId,
    qtyToOrder: input.qtyToOrder < supplierMinQty ? supplierMinQty : input.qtyToOrder,
    openReplenishId: input.replenishId,
  };
}
