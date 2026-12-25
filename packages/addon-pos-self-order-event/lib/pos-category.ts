// Pure port of the pos_self_order_event pos category patch.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/models/
//   pos_category.js (pinned 67611077d3ee): associatedProducts :4-9.
// The super getter stays with the caller.

export interface PosCategoryProduct {
  /** `product.service_tracking`. */
  readonly serviceTracking: string | null;
}

/**
 * `associatedProducts` (:4-9): event products are shown through the event
 * page, not as ordinary category products.
 */
export function filterAssociatedProducts<T extends PosCategoryProduct>(
  products: readonly T[],
): T[] {
  return products.filter((product) => product.serviceTracking !== 'event');
}
