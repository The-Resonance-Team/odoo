// Pure ports of the website_sale_stock extensions of stock.picking.
// Source: odoo-old/addons/website_sale_stock/models/stock_picking.py (pinned
// 67611077d3ee):22-71. Recordsets, writes and the translated UserError stay
// in the caller; the shared pickup decisions live in lib/pickup.ts.

import { isPickupAddressMismatch, shouldResetPickupPartner } from './pickup';
import type { PickupCheckInput } from './pickup';

// ---------------------------------------------------------------------------
// write (models/stock_picking.py:22-31)
// ---------------------------------------------------------------------------

export interface PickingCarrierChangeInput {
  readonly carrierChanged: boolean;
  readonly partnerPickupDeliveryMethodId: bigint | null;
  readonly carrierId: bigint | null;
}

/**
 * write (stock_picking.py:22-31): on a carrier change, a partner that is a
 * pickup location of another delivery method is reset to its parent. Unlike
 * the sale order write there is no keep_pickup_location context.
 */
export function shouldResetPickingPartner(input: PickingCarrierChangeInput): boolean {
  return (
    input.carrierChanged &&
    shouldResetPickupPartner(input.partnerPickupDeliveryMethodId, input.carrierId)
  );
}

// ---------------------------------------------------------------------------
// _check_pickup_location (models/stock_picking.py:33-46)
// ---------------------------------------------------------------------------

/** The UserError Odoo raises when a pickup address does not match its method. */
export const PICKUP_ADDRESS_REQUIRED_ERROR = 'pickup-address-required';

/**
 * _check_pickup_location (stock_picking.py:33-46): any pickup delivery with a
 * missing or other-method pickup address blocks the confirmation and
 * validation. Returns the error kind, or null when every picking is valid.
 */
export function checkPickupLocation(
  pickings: readonly PickupCheckInput[],
): typeof PICKUP_ADDRESS_REQUIRED_ERROR | null {
  return pickings.some((picking) => isPickupAddressMismatch(picking))
    ? PICKUP_ADDRESS_REQUIRED_ERROR
    : null;
}
