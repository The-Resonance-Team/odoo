// Pure port of the pos_event product template patch.
// Source: odoo-old/addons/pos_event/static/src/app/models/product_template.js
// (pinned 67611077d3ee) :4-20. The model lookup in the event_id getter is
// the caller's; the display decision is pure.

/** `canBeDisplayed`: any product carrying an event id is displayed. */
export function computeProductTemplateCanBeDisplayed(
  hasEvent: boolean,
  baseCanBeDisplayed: boolean,
): boolean {
  if (hasEvent) {
    return true;
  }
  return baseCanBeDisplayed;
}

/** The `_event_id` setter: keep the event id or clear it when no event. */
export function computeProductTemplateEventIdValue(
  event: { readonly id: number } | null | undefined,
): number | undefined {
  return event ? event.id : undefined;
}
