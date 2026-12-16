// Pure ports of Odoo 20 purchase_stock stock.warehouse.orderpoint buy
// behavior and stock.lot purchase history.
// Source: odoo-old/addons/purchase_stock/models/stock.py
//   _compute_days_to_order          :194-205
//   _compute_show_supplier         :207-212
//   _inverse_supplier_id           :214-218
//   _compute_effective_vendor_id   :226-228
//   _search_effective_vendor_id    :230-241
//   _search_available_vendor       :243-249
//   _get_po_history_product_ids    :251-257
//   _compute_show_supply_warning   :259-265
//   _get_default_route             :282-291
//   _quantity_in_progress          :354-362
//   _compute_purchase_order_ids    :371-380
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/**
 * _compute_days_to_order (stock.py:194-205): an orderpoint with a buy rule
 * uses the company's days-to-purchase; the rest keep their value. Odoo only
 * touches orderpoints whose value differs from the company's.
 */
export function computeDaysToOrder(input: {
  readonly daysToOrder: number;
  readonly companyDaysToPurchase: number;
  readonly hasBuyRule: boolean;
}): number {
  return input.hasBuyRule ? input.companyDaysToPurchase : input.daysToOrder;
}

/**
 * _compute_show_supplier (stock.py:207-212): the supplier column shows when
 * the orderpoint's effective route is one of the buy routes.
 */
export function computeShowSupplier(input: {
  readonly effectiveRouteId: bigint | null;
  /** stock.rule action 'buy' route ids. */
  readonly buyRouteIds: readonly bigint[];
}): boolean {
  return input.effectiveRouteId !== null && input.buyRouteIds.includes(input.effectiveRouteId);
}

/**
 * _inverse_supplier_id (stock.py:214-218): choosing a vendor without a route
 * sets the default buy route.
 */
export function computeSupplierRoute(input: {
  readonly routeId: bigint | null;
  readonly supplierId: bigint | null;
  /** _get_default_route(force_action: 'buy'). */
  readonly defaultBuyRouteId: bigint | null;
}): bigint | null {
  if (!input.routeId && input.supplierId) return input.defaultBuyRouteId;
  return input.routeId;
}

/**
 * _compute_effective_vendor_id (stock.py:226-228): the vendor set on the
 * orderpoint, else the one picked for the replenishment.
 */
export function computeEffectiveVendor(input: {
  readonly supplierPartnerId: bigint | null;
  readonly defaultSupplierPartnerId: bigint | null;
}): bigint | null {
  return input.supplierPartnerId ?? input.defaultSupplierPartnerId;
}

export interface VendorOrderpoint {
  readonly id: bigint;
  readonly vendorPartnerIds: readonly bigint[];
  readonly productId: bigint;
  readonly effectiveVendorId: bigint | null;
}

/**
 * _search_effective_vendor_id (stock.py:230-241): orderpoints with a vendor of
 * the target partners, or whose product was bought from them, and whose
 * effective vendor is one of them.
 */
export function filterEffectiveVendorOrderpoints(input: {
  readonly targetPartnerIds: readonly bigint[];
  readonly orderpoints: readonly VendorOrderpoint[];
  /** Products of purchase lines of the target partners. */
  readonly poHistoryProductIds: ReadonlySet<bigint>;
}): bigint[] {
  return input.orderpoints
    .filter(
      (orderpoint) =>
        orderpoint.vendorPartnerIds.some((id) => input.targetPartnerIds.includes(id)) ||
        input.poHistoryProductIds.has(orderpoint.productId),
    )
    .filter(
      (orderpoint) =>
        orderpoint.effectiveVendorId !== null &&
        input.targetPartnerIds.includes(orderpoint.effectiveVendorId),
    )
    .map((orderpoint) => orderpoint.id);
}

/**
 * _search_available_vendor (stock.py:243-249): orderpoints whose product has a
 * vendor among the searched partners, or whose effective vendor is one.
 */
export function filterAvailableVendorOrderpoints(input: {
  readonly vendorPartnerIds: readonly bigint[];
  readonly orderpoints: readonly {
    readonly id: bigint;
    readonly sellerPartnerIds: readonly bigint[];
    readonly effectiveVendorId: bigint | null;
  }[];
}): bigint[] {
  return input.orderpoints
    .filter(
      (orderpoint) =>
        orderpoint.sellerPartnerIds.some((id) => input.vendorPartnerIds.includes(id)) ||
        (orderpoint.effectiveVendorId !== null &&
          input.vendorPartnerIds.includes(orderpoint.effectiveVendorId)),
    )
    .map((orderpoint) => orderpoint.id);
}

export interface PoHistoryLine {
  readonly productId: bigint;
  readonly orderPartnerId: bigint;
  readonly state: string;
  readonly dateApprove: Date | null;
  readonly companyId: bigint;
}

/**
 * _get_po_history_product_ids (stock.py:251-257): products of confirmed,
 * approved purchase lines of the given partners (child_of) in the current
 * companies.
 */
export function getPoHistoryProductIds(input: {
  readonly lines: readonly PoHistoryLine[];
  readonly targetPartnerIds: readonly bigint[];
  /** res.partner child_of resolution; exact membership by default. */
  readonly isPartnerChildOf?: (partnerId: bigint) => boolean;
  readonly companyIds: readonly bigint[];
}): Set<bigint> {
  const isTarget = input.isPartnerChildOf ?? ((id: bigint) => input.targetPartnerIds.includes(id));
  const products = new Set<bigint>();
  for (const line of input.lines) {
    if (!isTarget(line.orderPartnerId)) continue;
    if (line.state !== 'purchase' || !line.dateApprove) continue;
    if (!input.companyIds.includes(line.companyId)) continue;
    products.add(line.productId);
  }
  return products;
}

/**
 * _compute_show_supply_warning (stock.py:259-265): on a buy orderpoint without
 * a warning, the warning shows when there is no vendor and no confirmed
 * purchase; otherwise the generic compute's value is kept.
 */
export function computeShowSupplyWarning(input: {
  readonly hasBuyRule: boolean;
  readonly currentShowSupplyWarning: boolean;
  readonly hasVendor: boolean;
  readonly hasConfirmedPurchase: boolean;
  readonly superShowSupplyWarning: boolean;
}): boolean {
  if (input.hasBuyRule && !input.currentShowSupplyWarning) {
    return !input.hasVendor && !input.hasConfirmedPurchase;
  }
  return input.superShowSupplyWarning;
}

export interface DefaultRouteResult {
  readonly routeId: bigint | null;
  /** True when the generic stock implementation computes the route. */
  readonly useSuper: boolean;
}

/**
 * _get_default_route (stock.py:282-291): when buying (or with no forced
 * action) and the product has a seller or a confirmed purchase, the first buy
 * route wins; a forced action with none gives an empty route; otherwise the
 * generic implementation runs.
 */
export function selectDefaultRoute(input: {
  readonly forceAction: string | null;
  readonly hasSellerOrConfirmedPurchase: boolean;
  readonly buyRouteIds: readonly bigint[];
  readonly superRouteId: bigint | null;
}): DefaultRouteResult {
  if (input.forceAction === null || input.forceAction === 'buy') {
    if (input.hasSellerOrConfirmedPurchase && input.buyRouteIds.length > 0) {
      return { routeId: input.buyRouteIds[0], useSuper: false };
    }
    if (input.forceAction) return { routeId: null, useSuper: false };
  }
  return { routeId: input.superRouteId, useSuper: true };
}

export interface OrderpointUom {
  readonly id: bigint;
  readonly productId: bigint;
  readonly locationId: bigint;
  readonly productUom: UnitOfMeasure;
  readonly uom: UnitOfMeasure;
}

/**
 * _quantity_in_progress (stock.py:354-362): the orderpoint's in-progress
 * quantity adds the incoming quantity of its product and location, converted
 * to its UoM without rounding.
 */
export function accumulateOrderpointQuantityInProgress(input: {
  readonly currentByOrderpoint: ReadonlyMap<bigint, number>;
  /** product._get_quantity_in_progress(location_ids) by product then location. */
  readonly qtyByProductLocation: ReadonlyMap<bigint, ReadonlyMap<bigint, number>>;
  readonly orderpoints: readonly OrderpointUom[];
}): Map<bigint, number> {
  const result = new Map(input.currentByOrderpoint);
  for (const orderpoint of input.orderpoints) {
    const productQty =
      input.qtyByProductLocation.get(orderpoint.productId)?.get(orderpoint.locationId) ?? 0;
    const productUomQty = computeQuantity(orderpoint.productUom, productQty, orderpoint.uom, {
      round: false,
    });
    result.set(orderpoint.id, (result.get(orderpoint.id) ?? 0) + productUomQty);
  }
  return result;
}

export interface LotMoveLine {
  readonly lotId: bigint;
  /** move.picking_id.location_id.usage. */
  readonly pickingLocationUsage: string;
  readonly purchaseOrderId: bigint | null;
}

/**
 * _compute_purchase_order_ids (stock.py:371-380): a lot's purchase orders are
 * the orders of its done move lines received from a supplier or transit
 * location, deduplicated in move-line order.
 */
export function computeLotPurchaseOrders(input: {
  readonly moveLines: readonly LotMoveLine[];
  readonly lotIds: readonly bigint[];
}): Map<bigint, bigint[]> {
  const byLot = new Map<bigint, bigint[]>();
  for (const line of input.moveLines) {
    if (!input.lotIds.includes(line.lotId)) continue;
    const received =
      line.pickingLocationUsage === 'supplier' || line.pickingLocationUsage === 'transit';
    if (!received || line.purchaseOrderId === null) continue;
    const orders = byLot.get(line.lotId) ?? [];
    if (!orders.includes(line.purchaseOrderId)) orders.push(line.purchaseOrderId);
    byLot.set(line.lotId, orders);
  }
  const result = new Map<bigint, bigint[]>();
  for (const lotId of input.lotIds) result.set(lotId, byLot.get(lotId) ?? []);
  return result;
}
