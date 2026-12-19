// Pure ports of event_sale's product.template extensions.
// Source: odoo-old/addons/event_sale/models/product_template.py (pinned
// 67611077d3ee):
//   _prepare_service_tracking_tooltip :7-10
//   _onchange_type_event             :12-15

/**
 * `_prepare_service_tracking_tooltip` (:7-10): the event tracking tooltip,
 * else the base tooltip.
 */
export function prepareServiceTrackingTooltip(
  serviceTracking: string | null,
  fallback: string,
): string {
  return serviceTracking === 'event' ? 'Create an Attendee for the selected Event.' : fallback;
}

/**
 * `_onchange_type_event` (:12-15): choosing the event tracking forces the
 * invoiced-on-order policy; other tracking values keep the policy.
 */
export function onchangeTypeEvent(serviceTracking: string | null, invoicePolicy: string): string {
  return serviceTracking === 'event' ? 'order' : invoicePolicy;
}
