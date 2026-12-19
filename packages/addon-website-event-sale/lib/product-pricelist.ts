// Pure port of the website_event_sale pricelist-item onchange warning.
// Source: odoo-old/addons/website_event_sale/models/product_pricelist.py
//   product.pricelist.item._onchange_event_sale_warning  :9-22

/** `product.pricelist.item.applied_on` selection values. */
export type PricelistAppliedOn =
  | '0_product_variant'
  | '1_product'
  | '2_product_category'
  | '3_global';

export interface EventSaleWarningInput {
  readonly minQuantity: number;
  readonly appliedOn: PricelistAppliedOn;
  /** `product_tmpl_id.service_tracking`; read only for '1_product'. */
  readonly productTemplateServiceTracking?: string | null;
  /** `product_id.service_tracking`; read only for '0_product_variant'. */
  readonly productServiceTracking?: string | null;
}

/** Odoo's onchange `warning` dict, as a value. */
export interface EventSaleWarning {
  readonly title: 'Warning';
  readonly message: string;
}

export const EVENT_TICKET_MIN_QUANTITY_WARNING =
  'A pricelist item with a positive min. quantity cannot be applied to this event tickets product.';

/**
 * `_onchange_event_sale_warning` (product_pricelist.py:9-22): a positive
 * minimum quantity on a rule targeting an event-tracking product warns that
 * the rule cannot apply to event tickets. Odoo returns a `warning` dict or
 * nothing.
 */
export function computeEventSaleWarning(input: EventSaleWarningInput): EventSaleWarning | null {
  if (input.minQuantity <= 0) {
    return null;
  }
  const targetsEventProduct =
    (input.appliedOn === '1_product' && input.productTemplateServiceTracking === 'event') ||
    (input.appliedOn === '0_product_variant' && input.productServiceTracking === 'event');
  return targetsEventProduct
    ? { title: 'Warning', message: EVENT_TICKET_MIN_QUANTITY_WARNING }
    : null;
}
