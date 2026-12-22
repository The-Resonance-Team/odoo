// Pure port of the DIN 5008 purchase shipping-address block.
//
// Source: odoo-old/addons/l10n_din5008_purchase/report/
// din5008_purchase_order_templates.xml:39-50 (Odoo 20). The contact widget,
// the address markup and the partner values stay in the caller; this module
// decides which cell renders and which partner it reads.

import { isPurchaseOrder, type PurchaseRecord } from './purchase-record';

/**
 * Contact-widget fields of the shipping address
 * (din5008_purchase_order_templates.xml:43,47): address, name and phone, with
 * no marker. The widget rendering itself is out of scope.
 */
export const SHIPPING_ADDRESS_CONTACT_FIELDS = ['address', 'name', 'phone'] as const;

/** The partner the shipping-address cell renders. */
export type PurchaseShippingAddressSource = 'destination' | 'warehouse';

/** The record fields the address-block decision reads. */
export interface PurchaseAddressBlockInput extends PurchaseRecord {
  /** `o.dest_address_id` is set. */
  readonly hasDestinationAddress?: boolean;
  /** `'picking_type_id' in o._fields` (purchase_stock defines the field). */
  readonly hasPickingTypeField?: boolean;
  /** `o.picking_type_id.warehouse_id` is set. */
  readonly hasWarehouse?: boolean;
}

export interface PurchaseAddressBlockPlan {
  /** The outer `<tr>` renders: the record is a purchase.order. */
  readonly showRow: boolean;
  /** The "Shipping Address:" cell renders. */
  readonly showShippingAddress: boolean;
  /** Which partner that cell renders, or null when no cell renders. */
  readonly shippingAddressSource: PurchaseShippingAddressSource | null;
}

/**
 * The address block of the purchase report
 * (din5008_purchase_order_templates.xml:40-48): the outer row renders for
 * every purchase.order, even with no cell; the cell prefers
 * `o.dest_address_id`, else the warehouse partner when the picking-type
 * field exists and its warehouse is set.
 */
export function purchaseAddressBlockPlan(
  input: PurchaseAddressBlockInput | null | undefined,
): PurchaseAddressBlockPlan {
  if (!isPurchaseOrder(input)) {
    return { showRow: false, showShippingAddress: false, shippingAddressSource: null };
  }
  if (input.hasDestinationAddress) {
    return { showRow: true, showShippingAddress: true, shippingAddressSource: 'destination' };
  }
  if (input.hasPickingTypeField && input.hasWarehouse) {
    return { showRow: true, showShippingAddress: true, shippingAddressSource: 'warehouse' };
  }
  return { showRow: true, showShippingAddress: false, shippingAddressSource: null };
}
