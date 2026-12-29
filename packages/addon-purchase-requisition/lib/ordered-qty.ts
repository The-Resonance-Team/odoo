// _compute_ordered_qty
// (odoo-old/addons/purchase_requisition/models/purchase_requisition.py:232-250).
//
// The ORM reads are the caller's: purchase orders in the 'purchase' state and
// their lines come in as plain values. The UoM conversion is addon-uom's
// computeQuantity (Odoo `_compute_quantity`), so the 'Product Unit' precision
// is an input.

import { computeQuantity } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { OpaqueId } from '@odoo/pkg-tax';

import type { RequisitionLineDisplayType } from './selections';

export interface RequisitionOrderedLine {
  readonly id: OpaqueId;
  readonly requisitionId: OpaqueId | null;
  readonly productId: OpaqueId | null;
  readonly uom: UnitOfMeasure | null;
  readonly displayType: RequisitionLineDisplayType | null;
}

export interface RequisitionOrderedPurchaseLine {
  readonly productId: OpaqueId | null;
  readonly uom: UnitOfMeasure | null;
  readonly productQty: number;
}

export interface RequisitionOrderedPurchaseOrder {
  readonly id: OpaqueId;
  readonly requisitionId: OpaqueId | null;
  readonly state: string;
  readonly lines: readonly RequisitionOrderedPurchaseLine[];
}

export interface RequisitionOrderedQtyInput {
  readonly lines: readonly RequisitionOrderedLine[];
  readonly purchaseOrders: readonly RequisitionOrderedPurchaseOrder[];
  /** decimal.precision 'Product Unit'. */
  readonly productUnitDigits: number;
}

export interface RequisitionOrderedQty {
  readonly id: OpaqueId;
  readonly qtyOrdered: number;
}

function sameUnit(left: UnitOfMeasure | null, right: UnitOfMeasure | null): boolean {
  if (left == null || right == null) return left == null && right == null;
  return left.id === right.id;
}

/**
 * The ordered quantity of every agreement line: the confirmed purchase order
 * quantities of the same product, converted to the line unit, counted once
 * per agreement and product (later lines of the same product get zero). A
 * display line is zero and does not claim its product.
 */
export function computeRequisitionOrderedQuantities(
  input: RequisitionOrderedQtyInput,
): readonly RequisitionOrderedQty[] {
  const purchaseLinesByRequisition = new Map<OpaqueId | null, RequisitionOrderedPurchaseLine[]>();
  for (const order of input.purchaseOrders) {
    if (order.state !== 'purchase') continue;
    const group = purchaseLinesByRequisition.get(order.requisitionId);
    if (group) group.push(...order.lines);
    else purchaseLinesByRequisition.set(order.requisitionId, [...order.lines]);
  }

  const seen = new Set<string>();
  return input.lines.map((line) => {
    if (line.displayType) return { id: line.id, qtyOrdered: 0 };
    let total = 0;
    for (const purchaseLine of purchaseLinesByRequisition.get(line.requisitionId) ?? []) {
      if (purchaseLine.productId !== line.productId) continue;
      total += sameUnit(purchaseLine.uom, line.uom)
        ? purchaseLine.productQty
        : computeQuantity(purchaseLine.uom, purchaseLine.productQty, line.uom, {
            digits: input.productUnitDigits,
          });
    }
    const key = `${String(line.requisitionId)}\u0000${String(line.productId)}`;
    if (seen.has(key)) return { id: line.id, qtyOrdered: 0 };
    seen.add(key);
    return { id: line.id, qtyOrdered: total };
  });
}
