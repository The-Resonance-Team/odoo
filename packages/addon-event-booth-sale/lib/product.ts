// Pure ports of event_booth_sale's product extensions.
// Source: odoo-old/addons/event_booth_sale/models/product_template.py (pinned
// 67611077d3ee):
//   _prepare_service_tracking_tooltip :12-16
//   _onchange_type_event_booth       :18-20
//   _service_tracking_blacklist      :22-24
//   _check_service_tracking_for_event_booths :26-44
// Source: odoo-old/addons/event_booth_sale/models/product_product.py:
//   _onchange_type_event_booth       :9-12
//   _check_service_tracking_for_event_booths :14-23
// The searches and writes stay in the caller.

/**
 * `_prepare_service_tracking_tooltip` (product_template.py:12-16): the booth
 * tooltip, else the base tooltip.
 */
export function prepareServiceTrackingTooltip(
  serviceTracking: string | null,
  fallback: string,
): string {
  return serviceTracking === 'event_booth' ? 'Mark the selected Booth as Unavailable.' : fallback;
}

/**
 * `_onchange_type_event_booth` (product_template.py:18-20 and
 * product_product.py:9-12): choosing the booth tracking forces the
 * invoiced-on-order policy; other tracking values keep the policy.
 */
export function onchangeTypeEventBooth(
  serviceTracking: string | null,
  invoicePolicy: string,
): string {
  return serviceTracking === 'event_booth' ? 'order' : invoicePolicy;
}

/**
 * `_service_tracking_blacklist` (product_template.py:22-24): the booth tracking
 * is added to the base blacklist.
 */
export function serviceTrackingBlacklist(base: readonly string[]): readonly string[] {
  return [...base, 'event_booth'];
}

/** The first booth category linked to a variant that is not an event booth. */
export interface LinkedBoothCategory {
  /** linked_booth_category.product_id.name. */
  readonly productName: string;
  readonly boothCategoryName: string;
}

export interface ProductTemplateServiceTrackingCheckInput {
  /** self.product_variant_ids.service_tracking. */
  readonly variantServiceTrackings: readonly (string | null)[];
  readonly linkedCategory: LinkedBoothCategory | null;
}

/**
 * `_check_service_tracking_for_event_booths` (product_template.py:26-44): a
 * template with a variant that is no longer a booth cannot change its
 * tracking when that variant is assigned to a booth category. Returns the
 * ValidationError message, or null; raising is the caller's.
 */
export function checkProductTemplateServiceTracking(
  input: ProductTemplateServiceTrackingCheckInput,
): string | null {
  const notEventBooth = input.variantServiceTrackings.filter(
    (tracking) => tracking !== 'event_booth',
  );
  if (notEventBooth.length === 0 || input.linkedCategory === null) return null;
  return `The "service_tracking" for the product template, ${input.linkedCategory.productName} cannot be changed because one of its variants is assigned to the Event Booth Category, ${input.linkedCategory.boothCategoryName}. The service_tracking must remain "Event Booth".`;
}

export interface ProductServiceTrackingCheckInput {
  /** The product's service_tracking. */
  readonly serviceTracking: string | null;
  /** The product's name. */
  readonly productName: string;
  /** The first booth category linked to the product, or null. */
  readonly linkedBoothCategoryName: string | null;
}

/**
 * `_check_service_tracking_for_event_booths` (product_product.py:14-23): a
 * product that is no longer a booth cannot change its tracking when it is
 * assigned to a booth category. Returns the ValidationError message, or null;
 * raising is the caller's.
 */
export function checkProductServiceTracking(
  input: ProductServiceTrackingCheckInput,
): string | null {
  if (input.serviceTracking === 'event_booth' || input.linkedBoothCategoryName === null) {
    return null;
  }
  return `You cannot change the service_tracking of the product ${input.productName} because it is already assigned to ${input.linkedBoothCategoryName}. The service_tracking must remain 'event_booth'.`;
}
