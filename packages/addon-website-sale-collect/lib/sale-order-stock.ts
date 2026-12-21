// Stock checks of a Click & Collect sale order
// (website_sale_collect/models/sale_order.py:126-167,185-197).

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/** One order line as read by the stock check (sale_order.py:136-167). */
export interface InsufficientStockLine {
  readonly id: number;
  readonly productId: number;
  readonly productUom: UnitOfMeasure;
  readonly productUomQty: number;
}

/** The product fields and free-quantity resolver of the stock check. */
export interface InsufficientStockProduct {
  readonly id: number;
  readonly isStorable: boolean;
  readonly allowOutOfStockOrder: boolean;
  readonly uom: UnitOfMeasure;
  /** `product._get_free_qty(warehouse_id=wh_id, **kwargs)` bound by the caller. */
  readonly freeQty: (warehouseId: number) => number;
}

/** Arguments of `_get_insufficient_stock_data` (sale_order.py:136-167). */
export interface InsufficientStockInput {
  readonly orderLines: readonly InsufficientStockLine[];
  readonly products: ReadonlyMap<number, InsufficientStockProduct>;
  readonly warehouseId: number;
  /** Already-resolved 'Product Unit' decimal precision for the UoM conversions. */
  readonly digits: number;
  readonly addAlerts?: boolean;
  readonly warningFor?: (desiredQuantity: number, availableQuantity: number) => string;
  readonly addWarning?: (lineId: number, message: string) => void;
}

/**
 * `_get_insufficient_stock_data` (sale_order.py:136-167): maps every order
 * line that exceeds the free quantity of a warehouse to the maximum quantity
 * available in its UoM.
 *
 * Lines are grouped by product; non-storable and continue-selling products are
 * skipped. Free stock is converted to the line's UoM rounded DOWN and
 * truncated to an integer (sale_order.py:150-157), then the line's own
 * quantity is consumed from the remaining stock rounded UP
 * (sale_order.py:166). With `addAlerts`, the warning text is planned on each
 * short line (sale_order.py:160-164).
 */
export function getInsufficientStockData(input: InsufficientStockInput): Map<number, number> {
  const insufficientStockData = new Map<number, number>();
  const linesByProduct = new Map<number, InsufficientStockLine[]>();
  for (const line of input.orderLines) {
    const lines = linesByProduct.get(line.productId);
    if (lines) {
      lines.push(line);
    } else {
      linesByProduct.set(line.productId, [line]);
    }
  }

  for (const [productId, lines] of linesByProduct) {
    const product = input.products.get(productId);
    // Odoo's empty product recordset is falsy and not storable: skip it.
    if (!product || !product.isStorable || product.allowOutOfStockOrder) {
      continue;
    }
    let freeQty = product.freeQty(input.warehouseId);
    for (const line of lines) {
      const freeQtyInUom = Math.max(
        Math.trunc(
          computeQuantity(product.uom, freeQty, line.productUom, {
            digits: input.digits,
            roundingMethod: 'DOWN',
          }),
        ),
        0,
      );
      if (line.productUomQty > freeQtyInUom) {
        insufficientStockData.set(line.id, freeQtyInUom);
        if (input.addAlerts) {
          if (!input.warningFor || !input.addWarning) {
            throw new Error('addAlerts requires warningFor and addWarning');
          }
          input.addWarning(line.id, input.warningFor(line.productUomQty, freeQtyInUom));
        }
      }
      freeQty -= computeQuantity(line.productUom, line.productUomQty, product.uom, {
        digits: input.digits,
      });
    }
  }
  return insufficientStockData;
}

/**
 * `_is_in_stock` (sale_order.py:126-134): all storable products fit in the
 * warehouse when there is no insufficient stock line.
 */
export function isInStock(input: InsufficientStockInput): boolean {
  return getInsufficientStockData(input).size === 0;
}

/**
 * `_can_be_delivered_with` (sale_order.py:185-197): an in-store method can
 * deliver when any of its stores has the stock; any other method checks the
 * shop warehouse.
 */
export function canBeDeliveredWith(
  deliveryMethod: { readonly deliveryType: string; readonly warehouseIds: readonly number[] },
  shopWarehouseId: number | null,
  hasStock: (warehouseId: number) => boolean,
): boolean {
  const warehouseIds =
    deliveryMethod.deliveryType === 'in_store'
      ? deliveryMethod.warehouseIds
      : shopWarehouseId == null
        ? []
        : [shopWarehouseId];
  return warehouseIds.some((warehouseId) => hasStock(warehouseId));
}

/**
 * `_get_preferred_delivery_method` (sale_order.py:56-60): only methods that
 * can fulfill the order are offered to the super preference.
 */
export function filterFulfillableDeliveryMethods<T>(
  deliveryMethods: readonly T[],
  canDeliver: (deliveryMethod: T) => boolean,
): T[] {
  return deliveryMethods.filter((deliveryMethod) => canDeliver(deliveryMethod));
}
