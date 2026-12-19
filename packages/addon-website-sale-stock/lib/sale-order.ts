// Pure ports of the website_sale_stock extensions of sale.order.
// Source: odoo-old/addons/website_sale_stock/models/sale_order.py (pinned
// 67611077d3ee):26-74. Recordsets, writes and the translated messages stay in
// the caller; the warehouse compute lives in lib/warehouse.ts and the
// checkout address in lib/pickup.ts.

import { shouldResetPickupPartner } from './pickup';

// ---------------------------------------------------------------------------
// write (models/sale_order.py:26-34)
// ---------------------------------------------------------------------------

export interface SaleOrderCarrierChangeInput {
  readonly carrierChanged: boolean;
  /** Whether the context carries keep_pickup_location. */
  readonly keepPickupLocation: boolean;
  readonly shippingPickupDeliveryMethodId: bigint | null;
  readonly carrierId: bigint | null;
}

/**
 * write (sale_order.py:26-34): on a carrier change, and without the
 * keep_pickup_location context, a shipping partner that is a pickup location
 * of another delivery method is reset to the order's customer partner.
 */
export function shouldResetShippingPartner(input: SaleOrderCarrierChangeInput): boolean {
  if (!input.carrierChanged || input.keepPickupLocation) return false;
  return shouldResetPickupPartner(input.shippingPickupDeliveryMethodId, input.carrierId);
}

// ---------------------------------------------------------------------------
// _set_delivery_method (models/sale_order.py:36-45)
// ---------------------------------------------------------------------------

export interface DeliveryMethodRatingInput {
  readonly pickupDeliveryMethodId: bigint | null;
  readonly deliveryMethodId: bigint | null;
}

/**
 * _set_delivery_method (sale_order.py:36-45): before rating another delivery
 * method, the customer address behind a pickup point replaces it, so the
 * pickup address is not used to fetch rates.
 */
export function shouldRestoreCustomerAddress(input: DeliveryMethodRatingInput): boolean {
  return (
    input.pickupDeliveryMethodId !== null &&
    input.deliveryMethodId !== null &&
    input.pickupDeliveryMethodId !== input.deliveryMethodId
  );
}

// ---------------------------------------------------------------------------
// action_open_delivery_wizard (models/sale_order.py:47-51)
// ---------------------------------------------------------------------------

/**
 * action_open_delivery_wizard (sale_order.py:47-51): the wizard context keeps
 * the order's shipping partner as default. The action values are the
 * caller's.
 */
export function buildDeliveryWizardContext(
  context: Readonly<Record<string, unknown>>,
  partnerShippingId: bigint | null,
): Record<string, unknown> {
  return { ...context, default_partner_shipping_id: partnerShippingId };
}
