// Pure port of the `product.template` extension of the Odoo 20
// `partnership` addon: the service-tracking selection entry and the
// saleable tracking types. Field storage and views stay with the caller.
//
// Source: odoo-old/addons/partnership/models/product_template.py:9-16

/** The selection value added to `service_tracking` (:10). */
export const PARTNERSHIP_SERVICE_TRACKING = 'partnership';

/** Its label (:10), English source text. */
export const PARTNERSHIP_SERVICE_TRACKING_LABEL = 'Membership / Partnership';

/** The `selection_add` entry (:10). */
export const PARTNERSHIP_SERVICE_TRACKING_SELECTION = {
  partnership: 'Membership / Partnership',
} as const;

/** The `ondelete` entry (:10): removing the selection resets products to the default. */
export const PARTNERSHIP_SERVICE_TRACKING_ONDELETE = {
  partnership: 'set default',
} as const;

/**
 * `_get_saleable_tracking_types` (:14-16): the base types plus
 * `'partnership'`, in that order.
 */
export function saleableTrackingTypes(baseTypes: readonly string[]): string[] {
  return [...baseTypes, PARTNERSHIP_SERVICE_TRACKING];
}

/** The saleable-product domain membership the Odoo test checks. */
export function isSaleableTrackingType(
  serviceTracking: string,
  baseTypes: readonly string[],
): boolean {
  return saleableTrackingTypes(baseTypes).includes(serviceTracking);
}
