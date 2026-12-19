// Pure ports of the website_event_sale checkout decisions.
// Source: odoo-old/addons/website_event_sale/models/sale_order.py
//   sale.order._filter_can_send_abandoned_cart_followup :123-127
//   sale.order._needs_customer_address                  :129-139
//   sale.order._is_cart_ready_for_checkout              :141-171

import { SeatsAvailabilityError, verifySeatsAvailability } from '@odoo/addon-event';

/** A cart line, reduced to the event field the follow-up and address reads use. */
export interface EventLine {
  readonly eventId: number | null;
}

export interface AbandonedCartFollowupInput {
  /** The super filter's decision for this order. */
  readonly superValue: boolean;
  /** `sale_available` of every ticket on the order's lines. */
  readonly ticketSaleAvailable: readonly boolean[];
}

/**
 * `_filter_can_send_abandoned_cart_followup` (sale_order.py:123-127): an order
 * the super filter keeps is dropped when one of its tickets is no longer on
 * sale (expired or sold out). Odoo's `all` over no ticket is true.
 */
export function canSendAbandonedCartFollowup(input: AbandonedCartFollowupInput): boolean {
  return input.superValue && input.ticketSaleAvailable.every(Boolean);
}

export interface CustomerAddressLine {
  readonly eventTicketId: number | null;
}

export interface NeedsCustomerAddressInput {
  /** The super implementation's decision. */
  readonly superValue: boolean;
  readonly orderLines: readonly CustomerAddressLine[];
  /** `ir.config_parameter` `website_event_sale.require_billing_details_for_events`. */
  readonly requireBillingDetailsForEvents: boolean;
}

/**
 * `_needs_customer_address` (sale_order.py:129-139): a cart made only of
 * event tickets asks for an address only when the billing-details setting is
 * on; any other cart keeps the super decision.
 */
export function needsCustomerAddress(input: NeedsCustomerAddressInput): boolean {
  if (input.orderLines.length > 0 && input.orderLines.every((line) => line.eventTicketId)) {
    return input.requireBillingDetailsForEvents;
  }
  return input.superValue;
}

/** One `event.registration` group of the order: same event, slot and ticket. */
export interface CheckoutRegistration {
  readonly saleOrderLineId: number | null;
  readonly slot: { readonly seatsAvailable: number; readonly displayName: string } | null;
  readonly ticket: {
    readonly seatsMax: number;
    readonly seatsAvailable: number;
    readonly name: string;
  } | null;
  /** `__count` of this order's registrations for the pair. */
  readonly count: number;
  /** Event-wide registrations of the pair; Odoo reads it inside `_get_seats_availability`. */
  readonly registered?: number;
}

/** One event of the order's non-cancelled ticket registrations. */
export interface CheckoutEvent {
  readonly eventName: string;
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly registrations: readonly CheckoutRegistration[];
}

export interface CartReadyInput {
  /** The super implementation's decision. */
  readonly superReady: boolean;
  readonly orderLines: readonly EventLine[];
  readonly events: readonly CheckoutEvent[];
}

export interface CartLineWarning {
  readonly saleOrderLineId: number;
  readonly message: string;
}

export interface CartReadyResult {
  readonly ready: boolean;
  /** Messages Odoo adds as blocking alerts on the order. */
  readonly blockingAlerts: string[];
  /** Messages Odoo adds as warnings on the order lines. */
  readonly lineWarnings: CartLineWarning[];
}

/**
 * `_is_cart_ready_for_checkout` (sale_order.py:141-171): without an event line
 * the super decision stands; otherwise each event verifies the seats of the
 * order's registrations per slot and ticket. A failed verification adds a
 * blocking alert and a warning on each concerned line, and makes the cart not
 * ready.
 */
export function checkCartReadyForCheckout(input: CartReadyInput): CartReadyResult {
  const result: { ready: boolean; blockingAlerts: string[]; lineWarnings: CartLineWarning[] } = {
    ready: input.superReady,
    blockingAlerts: [],
    lineWarnings: [],
  };
  if (!input.orderLines.some((line) => line.eventId)) {
    return result;
  }
  for (const event of input.events) {
    try {
      verifySeatsAvailability({
        eventName: event.eventName,
        seatsLimited: event.seatsLimited,
        seatsMax: event.seatsMax,
        seatsAvailable: event.seatsAvailable,
        combinations: event.registrations.map((registration) => ({
          slot: registration.slot,
          ticket: registration.ticket,
          count: registration.count,
          registered: registration.registered,
        })),
      });
    } catch (error) {
      if (!(error instanceof SeatsAvailabilityError)) {
        throw error;
      }
      result.ready = false;
      result.blockingAlerts.push(error.message);
      const warnedLineIds = new Set<number>();
      for (const registration of event.registrations) {
        const lineId = registration.saleOrderLineId;
        if (lineId === null || warnedLineIds.has(lineId)) {
          continue;
        }
        warnedLineIds.add(lineId);
        result.lineWarnings.push({ saleOrderLineId: lineId, message: error.message });
      }
    }
  }
  return result;
}
