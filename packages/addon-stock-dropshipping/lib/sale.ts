// Pure ports of the stock_dropshipping sale decisions.
// Source: odoo-old/addons/stock_dropshipping/models/sale.py (pinned
// 67611077d3ee), lines cited per function.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

import { selectDropshipPickingType, type PickingTypeCandidate } from './company';

export interface MtoRuleRef {
  readonly routeId: bigint;
  /** rule.picking_type_id.default_location_src_id.usage; null when unset. */
  readonly sourceUsage: string | null;
  /** rule.picking_type_id.default_location_dest_id.usage; null when unset. */
  readonly destinationUsage: string | null;
}

export interface IsMtoInput {
  /** sale.order.line.display_qty_widget. */
  readonly displayQtyWidget: boolean;
  readonly isMto: boolean;
  /** sale.order.line.route_ids. */
  readonly lineRouteIds: readonly bigint[];
  /** product_id.route_ids. */
  readonly productRouteIds: readonly bigint[];
  /** product_id.categ_id.total_route_ids. */
  readonly categoryTotalRouteIds: readonly bigint[];
  /** The pull rules of those routes, with their picking type locations. */
  readonly rules: readonly MtoRuleRef[];
}

/**
 * `SaleOrderLine._compute_is_mto` (sale.py:30-40): when the quantity widget
 * shows and the line is not already MTO, a rule whose picking type goes from a
 * supplier to a customer location makes it MTO. Routes come from the line, or
 * else from the product and its category.
 */
export function computeIsMto(input: IsMtoInput): boolean {
  if (!input.displayQtyWidget || input.isMto) {
    return input.isMto;
  }
  const routeIds =
    input.lineRouteIds.length > 0
      ? new Set(input.lineRouteIds)
      : new Set([...input.productRouteIds, ...input.categoryTotalRouteIds]);
  return input.rules.some(
    (rule) =>
      routeIds.has(rule.routeId) &&
      rule.sourceUsage === 'supplier' &&
      rule.destinationUsage === 'customer',
  );
}

export interface DropshipPurchaseLine {
  /** purchase.order.line._is_dropshipped(). */
  readonly isDropshipped: boolean;
  /** purchase.order.line.state; cancelled lines are ignored. */
  readonly state: string;
  /** purchase.order.line.product_id id. */
  readonly productId: bigint;
  /** purchase.order.line.product_qty. */
  readonly productQty: number;
  /** purchase.order.line.uom_id. */
  readonly uom: UnitOfMeasure;
}

export interface QtyProcurementInput {
  /** sale.order.line.product_id id. */
  readonly saleProductId: bigint;
  /** sale.order.line.product_uom_id. */
  readonly saleUom: UnitOfMeasure;
  /** sale.order.line.purchase_line_ids, read with sudo by the source. */
  readonly purchaseLines: readonly DropshipPurchaseLine[];
  /** decimal.precision 'Product Unit' digits, for the HALF-UP conversion. */
  readonly digits: number;
  /** super()._get_qty_procurement(). */
  readonly superQty: number;
}

/**
 * `SaleOrderLine._get_qty_procurement` (sale.py:42-54): when a non-cancelled
 * dropshipped purchase line exists and every purchase line is for the sale
 * line's product, the quantity is the sum of the non-cancelled purchase
 * quantities converted to the sale UoM with HALF-UP rounding. Otherwise the
 * base quantity is kept. The product comparison is Odoo's singleton record
 * equality: a recordset with two different products never matches.
 */
export function computeQtyProcurement(input: QtyProcurementInput): number {
  const lines = input.purchaseLines;
  const hasDropshipped = lines.some((line) => line.isDropshipped && line.state !== 'cancel');
  const sameProduct =
    lines.length > 0 && lines.every((line) => line.productId === input.saleProductId);
  if (!hasDropshipped || !sameProduct) {
    return input.superQty;
  }
  let qty = 0;
  for (const line of lines) {
    if (line.state === 'cancel') {
      continue;
    }
    qty += computeQuantity(line.uom, line.productQty, input.saleUom, {
      digits: input.digits,
      roundingMethod: 'HALF-UP',
    });
  }
  return qty;
}

/**
 * `SaleOrderLine._compute_product_updatable` (sale.py:56-61): a purchase user
 * cannot edit a line that already has purchase lines.
 */
export function computeProductUpdatable(
  superValue: boolean,
  hasPurchaseGroup: boolean,
  purchaseLineCount: number,
): boolean {
  return hasPurchaseGroup && purchaseLineCount > 0 ? false : superValue;
}

export interface PurchaseServiceOrderValues {
  readonly destAddressId?: bigint | null;
  readonly pickingTypeId?: bigint;
}

/**
 * `SaleOrderLine._purchase_service_prepare_order_values` (sale.py:63-72): when
 * a supplier-to-customer picking type exists, the service purchase order ships
 * to the sale order's shipping partner through that picking type.
 */
export function preparePurchaseServiceOrderValues<T extends object>(
  base: T,
  companyId: bigint,
  pickingTypeCandidates: readonly PickingTypeCandidate[],
  partnerShippingId: bigint | null,
): T & PurchaseServiceOrderValues {
  const dropshipOperationId = selectDropshipPickingType(companyId, pickingTypeCandidates);
  if (dropshipOperationId === null) {
    return base;
  }
  return {
    ...base,
    destAddressId: partnerShippingId,
    pickingTypeId: dropshipOperationId,
  };
}
