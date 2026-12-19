// Pure ports of event_product's product extensions.
// Source: odoo-old/addons/event_product/models/product_product.py and
// product_template.py (pinned 67611077d3ee)
//   _check_event_ticket_service_tracking :11-20
//   _service_tracking_blacklist          :11-13
// The raise and the ORM fields_get are the caller's.

/** The `service_tracking` value added by event_product (product_template.py:7-9). */
export const EVENT_SERVICE_TRACKING = 'event';

/** Its selection label, used by the constraint message. */
export const EVENT_SERVICE_TRACKING_LABEL = 'Event Registration';

/** The `service_tracking` field string the constraint reads through fields_get. */
export const SERVICE_TRACKING_FIELD_LABEL = 'Create on Order';

export interface ProductEventTicketInput {
  /** product.service_tracking. */
  readonly serviceTracking: string | null;
  /** len(product.event_ticket_ids). */
  readonly eventTicketCount: number;
}

/**
 * `_check_event_ticket_service_tracking` (product_product.py:11-20): every
 * product linked to an event ticket must track service as an event. Returns
 * Odoo's ValidationError message, or null when valid.
 */
export function checkEventTicketServiceTracking(
  products: readonly ProductEventTicketInput[],
): string | null {
  if (
    products.some(
      (product) =>
        product.eventTicketCount > 0 && product.serviceTracking !== EVENT_SERVICE_TRACKING,
    )
  ) {
    return `Products linked to an event ticket must have "${SERVICE_TRACKING_FIELD_LABEL}" set to "${EVENT_SERVICE_TRACKING_LABEL}".`;
  }
  return null;
}

/**
 * `_service_tracking_blacklist` (product_template.py:11-13): the base
 * blacklist plus 'event'.
 */
export function getServiceTrackingBlacklist(base: readonly string[] = []): readonly string[] {
  return [...base, EVENT_SERVICE_TRACKING];
}
