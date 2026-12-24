// _compute_price_unit
// (odoo-old/addons/purchase_requisition/models/purchase_requisition.py:257-268).
//
// The seller search (_select_seller with the vendor, quantity, start date and
// line unit) is an addon-product gap: the caller resolves the seller. The UoM
// price conversion is addon-uom's computePrice (Odoo `_compute_price`).

import { computePrice } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { OpaqueId } from '@odoo/pkg-tax';

import type { RequisitionState, RequisitionType } from './selections';

export interface RequisitionSellerInfo {
  readonly price: number;
  readonly uom: UnitOfMeasure | null;
}

export interface RequisitionLinePriceUnitInput {
  readonly requisitionState: RequisitionState;
  readonly requisitionType: RequisitionType;
  readonly vendorId: OpaqueId | null;
  readonly productId: OpaqueId | null;
  /** line.uom_id. */
  readonly lineUom: UnitOfMeasure | null;
  /** line.product_id._select_seller(...), or null when none matches. */
  readonly seller: RequisitionSellerInfo | null;
  /** line.product_id.standard_price. */
  readonly standardPrice: number;
}

/**
 * A draft purchase template with a vendor and a product takes the selected
 * seller price converted to the line unit, or the product standard price when
 * no seller matches. Every other line keeps its value: Odoo's `continue` is
 * null.
 */
export function computeRequisitionLinePriceUnit(
  input: RequisitionLinePriceUnitInput,
): number | null {
  if (
    input.requisitionState !== 'draft' ||
    input.requisitionType !== 'purchase_template' ||
    input.vendorId == null ||
    input.productId == null
  ) {
    return null;
  }
  if (!input.seller) return input.standardPrice;
  return computePrice(input.seller.price, input.seller.uom, input.lineUom);
}
