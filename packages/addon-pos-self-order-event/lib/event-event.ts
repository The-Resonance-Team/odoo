// Pure ports of the pos_self_order_event event.event extensions.
// Source: odoo-old/addons/pos_self_order_event/models/event_event.py
// (pinned 67611077d3ee):
//   _load_pos_self_data_fields :9-10
//   _can_return_content       :12-18
// The recordset, its sudo() and the super() decision stay with the caller.

/** The image sizes `_can_return_content` lets through when the event has tickets. */
export const EVENT_IMAGE_FIELDS = [
  'image_1920',
  'image_1024',
  'image_512',
  'image_256',
  'image_128',
] as const;

/** `_load_pos_self_data_fields` (:9-10): append `image_1024` to the super fields. */
export function extendPosSelfDataFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'image_1024'];
}

export interface CanReturnContentInput {
  readonly fieldName: string | null;
  /** `bool(event.event_ticket_ids)` after sudo. */
  readonly hasEventTickets: boolean;
  /** The decision `super()._can_return_content(field_name, access_token)` would take. */
  readonly superAllowed: boolean;
}

/**
 * `_can_return_content` (:12-18): an image size field is public when the event
 * has at least one ticket; every other case defers to the super decision.
 */
export function canReturnContent(input: CanReturnContentInput): boolean {
  if (
    input.fieldName !== null &&
    (EVENT_IMAGE_FIELDS as readonly string[]).includes(input.fieldName) &&
    input.hasEventTickets
  ) {
    return true;
  }
  return input.superAllowed;
}
