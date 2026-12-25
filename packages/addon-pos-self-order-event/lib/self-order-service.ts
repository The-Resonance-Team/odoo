// Pure ports of the pos_self_order_event self order service patch.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/services/
//   self_order_service.js (pinned 67611077d3ee):
//   eventImageUrl :20-24, addToCart :26-47.
// The websocket, the product init and the model create stay with the caller.

/** Odoo's placeholder asset for an event without an image. */
export const EVENT_PLACEHOLDER_IMAGE =
  '/pos_self_order_event/static/src/img/placeholder_thumbnail.png';

export interface EventImage {
  readonly id: number;
  /** `event.image_1024`. */
  readonly image1024: string | null;
}

/** `eventImageUrl` (:20-24): the event image, else the addon placeholder. */
export function eventImageUrl(event: EventImage): string {
  return event.image1024
    ? `/web/image/event.event/${event.id}/image_1024`
    : EVENT_PLACEHOLDER_IMAGE;
}

export type AddToCartPlan =
  | { readonly action: 'delegate' }
  | { readonly action: 'create-line'; readonly values: Record<string, unknown> };

export interface AddToCartInput {
  /** `productTemplate.service_tracking`. */
  readonly serviceTracking: string | null;
  /** The line values, already built by getEventOrderLineValues. */
  readonly values: Record<string, unknown>;
}

/**
 * `addToCart` (:26-47): an event product creates the order line directly,
 * every other product goes through the super implementation.
 */
export function planSelfOrderAddToCart(input: AddToCartInput): AddToCartPlan {
  if (input.serviceTracking !== 'event') {
    return { action: 'delegate' };
  }
  return { action: 'create-line', values: input.values };
}
