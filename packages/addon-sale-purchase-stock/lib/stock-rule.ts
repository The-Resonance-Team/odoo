// stock.rule extension (odoo-old/addons/sale_purchase_stock/models/stock_rule.py):
//   _notify_responsible :9-14
//
// The procurement, the recordset reads and the notification rendering stay in
// the caller.

import { mergeIds } from './ids';

export interface VendorNotificationPlan {
  /** origin_orders: the sale orders the notification is posted on. */
  readonly recordsToNotify: readonly bigint[];
  /** product responsible partner | origin_orders.user_id.partner_id, union order. */
  readonly partnerIdsToNotify: readonly bigint[];
}

export interface VendorNotificationInput {
  /** procurement.values.reference_ids.sale_ids (the references' sale order union). */
  readonly referenceSaleOrderIds: readonly bigint[];
  /** origin_orders.user_id.partner_id per origin sale order, null without a user. */
  readonly saleOrderUserPartnerIds: readonly (bigint | null)[];
  /** procurement.product_id.responsible_id.partner_id, null when unset. */
  readonly productResponsiblePartnerId: bigint | null;
}

/**
 * _notify_responsible: when the procurement references sale orders, the vendor
 * notification goes to the product responsible partner and the sale order
 * users (a recordset union, responsible first), posted on the origin orders.
 * Returns null when there is no origin order: Odoo then posts nothing.
 */
export function planVendorNotification(
  input: VendorNotificationInput,
): VendorNotificationPlan | null {
  const recordsToNotify = mergeIds(input.referenceSaleOrderIds, []);
  if (recordsToNotify.length === 0) return null;
  const partnerIdsToNotify: bigint[] = [];
  if (input.productResponsiblePartnerId !== null) {
    partnerIdsToNotify.push(input.productResponsiblePartnerId);
  }
  for (const partnerId of input.saleOrderUserPartnerIds) {
    if (partnerId !== null && !partnerIdsToNotify.includes(partnerId)) {
      partnerIdsToNotify.push(partnerId);
    }
  }
  return { recordsToNotify, partnerIdsToNotify };
}
