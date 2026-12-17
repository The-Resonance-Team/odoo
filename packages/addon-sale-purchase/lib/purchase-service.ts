// sale.order.line -> purchase service decisions (odoo-old/addons/
// sale_purchase/models/sale_order_line.py):
//   _onchange_service_product_uom_qty :26-36
//   write (quantity classification)   :51-69
//   _purchase_increase_ordered_qty    :99-112
//   _purchase_service_create (origin append) :272-276
//   _purchase_service_generation      :287-298
//   _purchase_service_match_supplier  :214-219
//
// The searches, writes, activities and vendors stay in the caller.

import { computeQuantity, floatCompare } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface PurchaseServiceWarning {
  readonly title: string;
  readonly message: string;
}

export const ORDERED_QUANTITY_DECREASED_TITLE = 'Ordered quantity decreased!';
export const ORDERED_QUANTITY_DECREASED_MESSAGE =
  'You are decreasing the ordered quantity! Do not forget to manually update the purchase order if needed.';

export interface PurchaseServiceWarningInput {
  readonly state: string | false | null;
  /** product_id.type. */
  readonly productType: string | false | null;
  /** product_id.service_tracking in the sale line company. */
  readonly serviceTracking: string | false | null;
  readonly productUomQty: number;
  /** self._origin.product_uom_qty. */
  readonly originProductUomQty: number;
  readonly qtyDelivered: number;
}

/**
 * _onchange_service_product_uom_qty (:26-36): decreasing the ordered quantity
 * of a subcontracting service warns the salesman, unless the delivered
 * quantity is already above the new one (then nothing is returned).
 */
export function computePurchaseServiceWarning(
  input: PurchaseServiceWarningInput,
): PurchaseServiceWarning | null {
  if (
    input.state !== 'sale' ||
    input.productType !== 'service' ||
    input.serviceTracking !== 'subcontract'
  ) {
    return null;
  }
  if (!(input.productUomQty < input.originProductUomQty)) return null;
  if (input.productUomQty < input.qtyDelivered) return null;
  return {
    title: ORDERED_QUANTITY_DECREASED_TITLE,
    message: ORDERED_QUANTITY_DECREASED_MESSAGE,
  };
}

export interface QuantityChangeLine {
  readonly id: bigint;
  /** line.product_uom_qty before the write. */
  readonly currentQty: number;
  /** product_id.service_tracking == 'subcontract' in the line company. */
  readonly isSubcontractService: boolean;
  readonly hasPurchaseLines: boolean;
}

export interface QuantityChangeClassification {
  /** line id -> old ordered quantity, for the increased lines. */
  readonly increased: ReadonlyMap<bigint, number>;
  /** line id -> old ordered quantity, for the decreased lines. */
  readonly decreased: ReadonlyMap<bigint, number>;
}

/**
 * The classification of write (:51-69): among the subcontracting service
 * lines that already generated purchase lines, a higher new quantity is an
 * increase and a lower one a decrease (float_compare at Product Unit
 * precision). The maps keep the old quantity in recordset order.
 */
export function classifyQuantityChanges(
  lines: readonly QuantityChangeLine[],
  newQty: number,
  precisionDigits: number,
): QuantityChangeClassification {
  const increased = new Map<bigint, number>();
  const decreased = new Map<bigint, number>();
  for (const line of lines) {
    if (!line.isSubcontractService || !line.hasPurchaseLines) continue;
    const comparison = floatCompare(line.currentQty, newQty, { precisionDigits });
    if (comparison === -1) increased.set(line.id, line.currentQty);
    if (comparison === 1) decreased.set(line.id, line.currentQty);
  }
  return { increased, decreased };
}

export type PurchaseQuantityIncreaseAction = 'update' | 'create' | 'ignore';

export interface PurchaseQuantityIncreaseInput {
  /** The last generated purchase line state; null when there is none. */
  readonly purchaseLineState: string | false | null;
  /** The new ordered quantity on the sale line, in its UoM. */
  readonly newQty: number;
  /** origin_values.get(line.id, 0.0): the sale line quantity before the write. */
  readonly originQty: number;
  readonly saleUom: UnitOfMeasure | null;
  /** last_purchase_line.uom_id. */
  readonly purchaseUom: UnitOfMeasure | null;
  readonly precisionDigits: number;
}

export interface PurchaseQuantityIncrease {
  readonly action: PurchaseQuantityIncreaseAction;
  /**
   * For 'update' the purchase quantity in the purchase UoM; for 'create' the
   * quantity forced on the new purchase line, in the sale UoM; 0 otherwise.
   */
  readonly quantity: number;
}

/**
 * _purchase_increase_ordered_qty (:99-112): a draft/sent/to-approve purchase
 * line is updated with the new quantity converted to its UoM; a confirmed or
 * cancelled one gets a new purchase line for the difference; any other state
 * does nothing.
 */
export function classifyPurchaseQuantityIncrease(
  input: PurchaseQuantityIncreaseInput,
): PurchaseQuantityIncrease {
  if (['draft', 'sent', 'to approve'].includes(String(input.purchaseLineState))) {
    return {
      action: 'update',
      quantity: computeQuantity(input.saleUom, input.newQty, input.purchaseUom, {
        digits: input.precisionDigits,
      }),
    };
  }
  if (['purchase', 'cancel'].includes(String(input.purchaseLineState))) {
    return { action: 'create', quantity: input.newQty - input.originQty };
  }
  return { action: 'ignore', quantity: 0 };
}

export interface PurchaseServiceGenerationInput {
  readonly serviceTracking: string | false | null;
  readonly purchaseLineCount: number;
}

/**
 * _purchase_service_generation (:287-298): a subcontracting service line
 * generates a purchase line only when it has none yet (a cancelled and
 * reconfirmed sale order does not regenerate).
 */
export function planPurchaseServiceGeneration(input: PurchaseServiceGenerationInput): boolean {
  return input.serviceTracking === 'subcontract' && !input.purchaseLineCount;
}

/**
 * _purchase_service_create origin append (:272-276): the purchase order origin
 * accumulates the sale order names, split on ", ". An empty origin splits to
 * [''], so the first append keeps Odoo's leading separator.
 */
export function computePurchaseOrderOrigin(currentOrigin: string, saleOrderName: string): string {
  const origins = (currentOrigin || '').split(', ');
  if (origins.includes(saleOrderName)) return currentOrigin;
  return [...origins, saleOrderName].join(', ');
}

export interface PurchaseServiceMatchInput {
  /** Whether the seller lookup returned a record. */
  readonly hasSeller: boolean;
  /** product_id.display_name, for the error message. */
  readonly productDisplayName: string;
}

export const NO_VENDOR_MESSAGE_PREFIX = 'There is no vendor associated to the product ';

/**
 * _purchase_service_match_supplier (:214-219): returns the user error message
 * when the product has no matching vendor, null otherwise. The message is
 * English (translation not ported); the caller raises UserError.
 */
export function computePurchaseServiceMatchError(input: PurchaseServiceMatchInput): string | null {
  if (input.hasSeller) return null;
  return `${NO_VENDOR_MESSAGE_PREFIX}${input.productDisplayName}. Please define a vendor for this product.`;
}
