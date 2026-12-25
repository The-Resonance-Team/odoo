// Pure port of the pos_self_order_event cart page patch.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   cart_page/cart_page.js (pinned 67611077d3ee): changeQuantity :11-19.
// The notification service and the super quantity change stay with the caller.

export interface CartLine {
  /** `line.event_ticket_id`, null when the line is not an event registration. */
  readonly eventTicketId: number | null;
}

export type CartQuantityPlan =
  | { readonly action: 'delegate'; readonly increase: boolean }
  | { readonly action: 'warning'; readonly message: string };

/**
 * `changeQuantity` (:11-19): a line linked to an event registration cannot
 * change quantity; it warns instead. Other lines defer to the super method.
 */
export function planCartQuantityChange(line: CartLine, increase: boolean): CartQuantityPlan {
  if (!line.eventTicketId) {
    return { action: 'delegate', increase };
  }
  return {
    action: 'warning',
    message: 'You cannot change quantity for a line linked with an event registration',
  };
}
