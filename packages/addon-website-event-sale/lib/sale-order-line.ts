// Pure ports of the website_event_sale sale order line computes.
// Source: odoo-old/addons/website_event_sale/models/sale_order_line.py
//   sale.order.line._compute_name_short             :10-16
//   sale.order.line._should_show_strikethrough_price :18-20
//   sale.order.line._is_reorder_allowed             :22-23
//   sale.order.line._is_sellable                    :25-31

export interface NameShortInput {
  /** `name_short` computed by the super implementation. */
  readonly superNameShort: string;
  /** `event_ticket_id.display_name`; null when the line has no ticket. */
  readonly ticketDisplayName: string | null;
}

/**
 * `_compute_name_short` (sale_order_line.py:10-16): a ticket line shows the
 * ticket display name instead of the product name.
 */
export function computeNameShort(input: NameShortInput): string {
  return input.ticketDisplayName ?? input.superNameShort;
}

export interface StrikethroughPriceInput {
  readonly superValue: boolean;
  readonly eventId: number | null;
}

/**
 * `_should_show_strikethrough_price` (sale_order_line.py:18-20): the
 * strikethrough price is hidden on event lines.
 */
export function shouldShowStrikethroughPrice(input: StrikethroughPriceInput): boolean {
  return input.superValue && !input.eventId;
}

export interface ReorderAllowedInput {
  readonly superValue: boolean;
  readonly eventId: number | null;
}

/** `_is_reorder_allowed` (sale_order_line.py:22-23): never for event lines. */
export function isReorderAllowed(input: ReorderAllowedInput): boolean {
  return !input.eventId && input.superValue;
}

export interface SellableInput {
  readonly superValue: boolean;
  /** `product_id.service_tracking`. */
  readonly productServiceTracking: string | null;
  /**
   * `linked_line_id.product_id.service_tracking`; null when there is no
   * linked line (an empty recordset, so Odoo compares False != 'event').
   */
  readonly linkedLineProductServiceTracking: string | null;
}

/**
 * `_is_sellable` (sale_order_line.py:25-31): ticket lines and the additional
 * products linked to them are not sellable, so the cart has no update button
 * for them.
 */
export function isSellable(input: SellableInput): boolean {
  return (
    input.superValue &&
    input.productServiceTracking !== 'event' &&
    input.linkedLineProductServiceTracking !== 'event'
  );
}
