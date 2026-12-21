// Pure port of the website_event_sale cart line update side effect.
// Source: odoo-old/addons/website_event_sale/models/sale_order.py
//   sale.order._cart_update_order_line  :97-121

/** A registration of the order, with the fields the search filters and orders on. */
export interface RegistrationForCancellation {
  readonly id: number;
  readonly state: string;
  readonly saleOrderId: number | null;
  readonly eventSlotId: number | null;
  readonly eventTicketId: number | null;
  /** `create_date`, the search order key; ISO string or epoch milliseconds. */
  readonly createDate: string | number;
}

/** The slot and ticket of the line passed to the cart update. */
export interface CartLineEventRef {
  readonly eventSlotId: number | null;
  readonly eventTicketId: number | null;
}

/** The line returned by the super cart update. */
export interface UpdatedCartLine {
  readonly productUomQty: number;
  readonly eventTicketId: number | null;
}

export interface PlanRegistrationCancellationInput {
  readonly orderId: number;
  /** `order_line.product_uom_qty` before the update. */
  readonly oldQuantity: number;
  /** The line being updated; its slot and ticket feed the search domain. */
  readonly orderLine: CartLineEventRef;
  /** The line returned by the super update. */
  readonly updatedLine: UpdatedCartLine | null;
  /** The order's registrations, in any order. */
  readonly registrations: readonly RegistrationForCancellation[];
}

function compareCreateDate(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  const left = String(a);
  const right = String(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * `_cart_update_order_line` (sale_order.py:97-121): when a ticket line shrinks,
 * the registrations of the order for the line's slot and ticket are searched
 * by `create_date asc`, offset by the new quantity and limited to the removed
 * quantity, then cancelled. This returns their ids; the caller cancels them.
 */
export function planRegistrationCancellation(input: PlanRegistrationCancellationInput): number[] {
  const updatedLine = input.updatedLine;
  if (!updatedLine || !updatedLine.eventTicketId) {
    return [];
  }
  const removedQuantity = input.oldQuantity - updatedLine.productUomQty;
  if (!(removedQuantity > 0)) {
    return [];
  }
  const offset = Math.trunc(updatedLine.productUomQty);
  const limit = Math.trunc(removedQuantity);
  return input.registrations
    .filter(
      (registration) =>
        registration.state !== 'cancel' &&
        registration.saleOrderId === input.orderId &&
        (registration.eventSlotId ?? null) === (input.orderLine.eventSlotId ?? null) &&
        registration.eventTicketId === input.orderLine.eventTicketId,
    )
    .sort((a, b) => compareCreateDate(a.createDate, b.createDate))
    .slice(offset, offset + limit)
    .map((registration) => registration.id);
}
