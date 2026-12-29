// purchase.order.line._compute_price_unit_and_date_planned_and_name override
// (odoo-old/addons/purchase_requisition/models/purchase.py:103-130).
//
// Only the agreement-line matching, price conversion and description are
// ported. The rest of the overridden compute (selected seller, date planned,
// translated product description) stays with the caller or is an addon gap;
// the UoM price conversion is addon-uom's computePrice.

import { computePrice } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { OpaqueId } from '@odoo/pkg-tax';

import type { RequisitionLineDisplayType } from './selections';

export interface RequisitionLineMatch {
  readonly id: OpaqueId;
  readonly productId: OpaqueId | null;
  readonly uom: UnitOfMeasure | null;
  readonly priceUnit: number;
  readonly productDescriptionVariants?: string | null;
}

export interface SelectRequisitionLineInput {
  readonly displayType: RequisitionLineDisplayType | null;
  readonly productId: OpaqueId | null;
  readonly uom: UnitOfMeasure | null;
  readonly requisitionLines: readonly RequisitionLineMatch[];
}

function sameUnit(left: UnitOfMeasure | null, right: UnitOfMeasure | null): boolean {
  if (left == null || right == null) return left == null && right == null;
  return left.id === right.id;
}

/**
 * The agreement line a purchase line takes its price and description from:
 * display lines and products absent from the agreement have none; among the
 * product matches an exact unit match wins, otherwise the last one is kept.
 */
export function selectRequisitionLineForPurchaseLine(
  input: SelectRequisitionLineInput,
): RequisitionLineMatch | null {
  if (input.displayType || input.productId == null) return null;
  if (!input.requisitionLines.some((line) => line.productId === input.productId)) return null;
  let match: RequisitionLineMatch | null = null;
  for (const line of input.requisitionLines) {
    if (line.productId !== input.productId) continue;
    match = line;
    if (sameUnit(line.uom, input.uom)) break;
  }
  return match;
}

/** line.uom_id._compute_price(line.price_unit, pol.uom_id). */
export function computeRequisitionPurchaseLinePriceUnit(
  requisitionLinePriceUnit: number,
  requisitionLineUom: UnitOfMeasure | null,
  purchaseLineUom: UnitOfMeasure | null,
): number {
  return computePrice(requisitionLinePriceUnit, requisitionLineUom, purchaseLineUom);
}

/** The purchase line name with the agreement line's variant description. */
export function computeRequisitionPurchaseLineName(
  productName: string,
  productDescriptionVariants?: string | null,
): string {
  return productDescriptionVariants ? `${productName}\n${productDescriptionVariants}` : productName;
}
