// _compute_product_uom_qty (:686-690) and _compute_product_uom_id (:692-701) of
// odoo-old/addons/sale/models/sale_order_line.py.
//
// product.template._default_uom_id is an addon-product gap (it needs the uom
// data record), so the caller passes the unit UoM.

import type { OpaqueId } from '@odoo/pkg-tax';

/** _compute_product_uom_qty: a display line has no quantity; other lines keep theirs. */
export function computeSaleLineProductUomQty(
  quantity: number,
  displayType: string | false | null | undefined,
): number {
  return displayType ? 0.0 : quantity;
}

export interface SaleLineProductUomIdInput {
  readonly displayType?: string | false | null;
  readonly productId: OpaqueId | null;
  readonly isDownpayment?: boolean;
  /** product_id.uom_id. */
  readonly productUomId: OpaqueId | null;
  /** product.template._default_uom_id(). */
  readonly defaultUnitUomId: OpaqueId | null;
}

/**
 * _compute_product_uom_id: display lines have none, productless non-downpayment
 * lines get the company unit UoM, everything else its product's UoM (an empty
 * product gives Odoo's False, null here).
 */
export function computeSaleLineProductUomId(input: SaleLineProductUomIdInput): OpaqueId | null {
  if (input.displayType) return null;
  if (!input.productId && !input.isDownpayment) return input.defaultUnitUomId;
  return input.productUomId;
}
