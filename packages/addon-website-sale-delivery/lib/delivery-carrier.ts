// Website delivery estimate settings of delivery.carrier.
// Odoo 20 source: odoo-old/addons/website_sale/models/delivery_carrier.py:28-78.
// (website_sale_delivery was merged into website_sale in Odoo 16, commit 74a17c1b2664.)

/** _get_delivery_estimate_supported_types (:42-48): only these types estimate a date. */
export const DELIVERY_ESTIMATE_SUPPORTED_TYPES: readonly string[] = ['fixed', 'base_on_rule'];

/** _get_delivery_estimate_supported_types (:42-48). */
export function getDeliveryEstimateSupportedTypes(): readonly string[] {
  return DELIVERY_ESTIMATE_SUPPORTED_TYPES;
}

/** The estimated-delivery fields that a delivery-type write (:28-40) can reset. */
export interface DeliveryEstimateSettings {
  readonly enableDeliveryEstimate: boolean;
  readonly deliveryEstimateLeadDays: number;
  readonly deliveryEstimateRangeDays: number;
  readonly deliveryCalendarId: number | false;
}

/** What a delivery-type write changes. */
export interface DeliveryTypeWritePlan {
  /** The estimate fields to write; empty when nothing is reset. */
  readonly estimateValues: Partial<DeliveryEstimateSettings>;
  readonly resetEstimate: boolean;
}

/**
 * write (:28-40): a delivery type outside the supported types resets the
 * estimate flag, the lead/range days and the calendar. A write without the
 * `delivery_type` key changes nothing.
 */
export function planDeliveryTypeWrite(
  vals: { readonly deliveryType?: string | false | null },
  supportedTypes: readonly string[] = DELIVERY_ESTIMATE_SUPPORTED_TYPES,
): DeliveryTypeWritePlan {
  if (!Object.hasOwn(vals, 'deliveryType')) {
    return { estimateValues: {}, resetEstimate: false };
  }
  const deliveryType = vals.deliveryType;
  if (typeof deliveryType === 'string' && supportedTypes.includes(deliveryType)) {
    return { estimateValues: {}, resetEstimate: false };
  }
  return {
    resetEstimate: true,
    estimateValues: {
      enableDeliveryEstimate: false,
      deliveryEstimateLeadDays: 0,
      deliveryEstimateRangeDays: 0,
      deliveryCalendarId: false,
    },
  };
}

/**
 * _get_estimate_delivery_days (:50-70): the open days inside the
 * `lead .. lead + range` window. `availableDays` is the ordered, unique ISO
 * dates of the delivery calendar's work intervals; the calendar itself is the
 * caller's.
 */
export function getEstimateDeliveryDays(input: {
  readonly enableDeliveryEstimate: boolean;
  readonly leadDays: number;
  readonly rangeDays: number;
  readonly availableDays: readonly string[];
}): string[] {
  if (!input.enableDeliveryEstimate) return [];
  const maxRangeDays = input.leadDays + input.rangeDays;
  return input.availableDays.slice(input.leadDays, maxRangeDays + 1);
}

/** The English "MMM d, yyyy" format, in UTC so a date never shifts. */
export function defaultEstimateDateFormat(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * _format_estimate_delivery_date (:72-78): "MMM d, yyyy". Odoo formats in the
 * user's locale; the default here is English and `formatDate` is the seam.
 */
export function formatEstimateDeliveryDate(
  estimatedDate: Date,
  formatDate: (date: Date) => string = defaultEstimateDateFormat,
): string {
  return formatDate(estimatedDate);
}
