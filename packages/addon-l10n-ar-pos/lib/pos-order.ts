// Pure port of the Argentina POS order and screen decisions.
//
// Source: the frontend patches under
// odoo-old/addons/l10n_ar_pos/static/src/app/ (Odoo 20 @ 67611077d3ee).
// Screens, order records, RPCs and writes stay in the caller: these functions
// decide field values and whether a base implementation is delegated to.

import type { Id } from './types';

/**
 * `PaymentScreen.onMounted` (screens/payment_screen/payment_screen.js:5-10):
 * an Argentine POS forces `currentOrder.setToInvoice(true)`; any other POS
 * keeps the base behavior. Returns whether the flag is set.
 */
export function shouldSetToInvoice(isAr: boolean): boolean {
  return isAr;
}

/** Input of `orderPartnerId`. */
export interface OrderPartnerInput {
  readonly isAr: boolean;
  /** `this.pos.getOrder().partner_id`; null or undefined when unset. */
  readonly currentPartnerId: Id | null | undefined;
  /** `this.pos.config._consumidor_final_anonimo_id`. */
  readonly consumidorFinalId: Id;
}

/**
 * `ProductScreen.setup`'s onMounted hook
 * (screens/product_screen/product_screen.js:9-13): an Argentine order
 * without a partner gets the anonymous final consumer. Returns the id to
 * assign, or undefined when Odoo assigns nothing (a partner is already set or
 * the POS is not Argentinean).
 */
export function orderPartnerId(input: OrderPartnerInput): Id | undefined {
  if (input.isAr && input.currentPartnerId == null) {
    return input.consumidorFinalId;
  }
  return undefined;
}

/** Input of `refundOrderPartnerId`. */
export interface RefundOrderPartnerInput {
  readonly isAr: boolean;
  /** The `partner` argument, as an id (null when no partner was chosen). */
  readonly partnerId: Id | null;
  /** `destinationOrder.getPartner()?.id`; null when it has no partner. */
  readonly destinationPartnerId: Id | null;
  /** `this.pos.config._consumidor_final_anonimo_id`. */
  readonly consumidorFinalId: Id;
}

/**
 * `TicketScreen.setPartnerToRefundOrder`
 * (screens/ticket_screen/ticket_screen.js:4-18): in an Argentine POS the
 * refund order partner is set only when a partner is given and the
 * destination order has none or has the anonymous final consumer; every
 * other case does nothing. Any other POS delegates to the base method.
 *
 * Returns the partner id to set, null when nothing is set, or undefined when
 * the caller must delegate to the base implementation.
 */
export function refundOrderPartnerId(input: RefundOrderPartnerInput): Id | null | undefined {
  if (!input.isAr) {
    return undefined;
  }
  const destinationIsEmpty = input.destinationPartnerId == null;
  if (
    input.partnerId != null &&
    (destinationIsEmpty || input.destinationPartnerId === input.consumidorFinalId)
  ) {
    return input.partnerId;
  }
  return null;
}
