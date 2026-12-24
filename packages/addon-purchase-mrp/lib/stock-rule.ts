// Pure port of the Odoo 20 purchase_mrp stock.rule extension.
// Source: odoo-old/addons/purchase_mrp/models/stock_rule.py:9-13.
// The vendor notification posting stays in the caller; only whom to notify is
// computed here.

export interface VendorNotificationInput {
  /** procurement.values.group_id.mrp_production_ids, or null without a group. */
  readonly groupProductionIds: readonly bigint[] | null;
  /** procurement.product_id.responsible_id.partner_id, or null. */
  readonly productResponsiblePartnerId: bigint | null;
  /** production id -> production.user_id.partner_id, or null. */
  readonly productionUserPartnerIds: ReadonlyMap<bigint, bigint | null>;
}

export interface VendorNotificationPlan {
  /** The origin manufacturing orders. */
  readonly originOrderIds: readonly bigint[];
  /** The partners to notify: product responsible then production users. */
  readonly notifiedPartnerIds: readonly bigint[];
}

/**
 * _notify_responsible (stock_rule.py:9-13): when a procurement comes from a
 * manufacturing order group, the product's responsible and the productions'
 * users are notified. Returns null when there are no origin orders, so Odoo
 * posts nothing.
 */
export function planVendorNotification(
  input: VendorNotificationInput,
): VendorNotificationPlan | null {
  const originOrderIds = input.groupProductionIds ?? [];
  if (originOrderIds.length === 0) return null;
  const notifiedPartnerIds: bigint[] = [];
  const push = (id: bigint | null): void => {
    if (id !== null && !notifiedPartnerIds.includes(id)) notifiedPartnerIds.push(id);
  };
  push(input.productResponsiblePartnerId);
  for (const productionId of originOrderIds) {
    push(input.productionUserPartnerIds.get(productionId) ?? null);
  }
  return { originOrderIds, notifiedPartnerIds };
}
