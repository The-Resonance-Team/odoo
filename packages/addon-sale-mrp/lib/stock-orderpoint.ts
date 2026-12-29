// Pure port of the sale_mrp extension of stock.warehouse.orderpoint.
// Source: odoo-old/addons/sale_mrp/models/stock_orderpoint.py:4-21.
// The search and the group-by are expressed over plain values.

export interface DraftManufacturingOrder {
  readonly productId: bigint;
  readonly locationDestId: bigint;
  readonly productQty: number;
  readonly saleLineId: bigint | null;
  readonly state: string;
}

export interface OrderpointRef {
  readonly id: bigint;
  readonly productId: bigint;
  readonly locationId: bigint;
}

/**
 * _quantity_in_progress: draft manufacturing orders that come from a sale line
 * add their product quantity to the orderpoint of the same product and
 * location. Odoo groups them by (product, destination location); a location
 * with no group adds nothing.
 */
export function addDraftMoQuantityInProgress(
  base: ReadonlyMap<bigint, number>,
  orderpoints: readonly OrderpointRef[],
  manufacturingOrders: readonly DraftManufacturingOrder[],
): ReadonlyMap<bigint, number> {
  const quantities = new Map(base);
  const inProgressByProduct = new Map<bigint, Map<bigint, number>>();
  for (const mo of manufacturingOrders) {
    if (mo.state !== 'draft' || mo.saleLineId === null) continue;
    const byLocation = inProgressByProduct.get(mo.productId) ?? new Map<bigint, number>();
    byLocation.set(mo.locationDestId, (byLocation.get(mo.locationDestId) ?? 0) + mo.productQty);
    inProgressByProduct.set(mo.productId, byLocation);
  }
  for (const orderpoint of orderpoints) {
    const inProgress = inProgressByProduct.get(orderpoint.productId)?.get(orderpoint.locationId);
    if (inProgress === undefined) continue;
    quantities.set(orderpoint.id, (quantities.get(orderpoint.id) ?? 0) + inProgress);
  }
  return quantities;
}
