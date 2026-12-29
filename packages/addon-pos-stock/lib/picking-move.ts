// Pure parts of pos_stock's `stock.picking` extension around moves: the move
// values, owner assignment on returns and the confirmation-email filter.

export interface StockMoveVals {
  uom_id: number;
  picking_id: number;
  picking_type_id: number;
  product_id: number;
  product_uom_qty: number;
  location_id: number;
  location_dest_id: number;
  company_id: number;
  never_product_template_attribute_value_ids: number[];
}

/** `_prepare_stock_move_vals`: demand is the absolute sum of the line quantities. */
export function prepareStockMoveVals(input: {
  firstLine: {
    productUomId: number;
    productId: number;
    attributeValues: readonly { id: number; createVariant: string }[];
  };
  orderLines: readonly { qtyToMove: number }[];
  pickingId: number;
  pickingTypeId: number;
  locationId: number;
  locationDestId: number;
  companyId: number;
}): StockMoveVals {
  return {
    uom_id: input.firstLine.productUomId,
    picking_id: input.pickingId,
    picking_type_id: input.pickingTypeId,
    product_id: input.firstLine.productId,
    product_uom_qty: Math.abs(input.orderLines.reduce((sum, line) => sum + line.qtyToMove, 0)),
    location_id: input.locationId,
    location_dest_id: input.locationDestId,
    company_id: input.companyId,
    never_product_template_attribute_value_ids: input.firstLine.attributeValues
      .filter((value) => value.createVariant === 'no_variant')
      .map((value) => value.id),
  };
}

export interface OwnerMoveLine {
  productId: number;
  ownerId: number | null;
  quantity: number;
}

export interface ReturnableQty {
  productId: number;
  ownerId: number | null;
  quantity: number;
}

export interface OwnerAssignmentPlan {
  owners: Array<number | null>;
  remaining: ReturnableQty[];
}

/**
 * `_link_owner_on_return_picking`: walk the returnable quantities of the
 * refunded picking and hand each owner to a matching move line until its
 * quantity runs out. Odoo overwrites the owner on every match, so the last
 * matching owner wins.
 */
export function planOwnerAssignment(input: {
  moveLines: readonly OwnerMoveLine[];
  returnable: readonly ReturnableQty[];
}): OwnerAssignmentPlan {
  const byKey = new Map<string, ReturnableQty>();
  for (const entry of input.returnable) {
    byKey.set(`${entry.productId}:${entry.ownerId ?? 0}`, { ...entry });
  }
  const entries = [...byKey.values()];
  const owners: Array<number | null> = [];
  for (const moveLine of input.moveLines) {
    let owner: number | null = null;
    for (const entry of entries) {
      if (moveLine.productId === entry.productId && entry.ownerId && entry.quantity > 0) {
        owner = entry.ownerId;
        entry.quantity -= moveLine.quantity;
      }
    }
    owners.push(owner);
  }
  return { owners, remaining: entries };
}

/** `_send_confirmation_email`: no mail for counter sales or PoS pickings. */
export function shouldSendConfirmationEmail(input: {
  pickingTypeId: number;
  warehousePosTypeId: number | null;
  posSessionId: number | null;
  posOrderShippingDate: string | null;
}): boolean {
  const isPosPickingType = input.pickingTypeId === input.warehousePosTypeId;
  const isCounterSale = Boolean(input.posSessionId) && !input.posOrderShippingDate;
  return !isPosPickingType && !isCounterSale;
}
