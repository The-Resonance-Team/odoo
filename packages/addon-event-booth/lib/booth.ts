// Pure ports of event.booth computes, searches and defaults, plus the
// event.booth.category field defaults.
// Source: odoo-old/addons/event_booth/models/event_booth.py (pinned 67611077d3ee)
//   _compute_contact_name  :30-34
//   _compute_contact_email :36-40
//   _compute_contact_phone :42-46
//   _compute_is_available  :48-51
//   _search_is_available   :53-56
// Source: odoo-old/addons/event_booth/models/event_booth_category.py:13-15
// The ORM, the recordsets and the writes stay in the caller.

/** The `state` selection values (event_booth.py:24-27). */
export const BOOTH_STATES = ['available', 'unavailable'] as const;

export type BoothState = (typeof BOOTH_STATES)[number];

/** The `state` default (event_booth.py:24-27): 'available'. */
export const DEFAULT_BOOTH_STATE: BoothState = 'available';

/** `event.booth.category` field defaults (event_booth_category.py:13-15). */
export const BOOTH_CATEGORY_DEFAULTS = { active: true, sequence: 10 } as const;

/** A search domain: Odoo's list of `(field, operator, value)` triples. */
export type BoothDomain = readonly (readonly [string, string, unknown])[];

/**
 * An empty contact value takes the partner's; a filled one is kept, so a
 * direct write sticks. Odoo's `False` is `null` here.
 */
function filledContactValue(current: string | null, partnerValue: string | null): string | null {
  return current || partnerValue || null;
}

/**
 * `_compute_contact_name` (event_booth.py:30-34): an empty renter name takes
 * the partner's name.
 */
export function computeContactName(
  contactName: string | null,
  partnerName: string | null,
): string | null {
  return filledContactValue(contactName, partnerName);
}

/**
 * `_compute_contact_email` (event_booth.py:36-40): an empty renter email
 * takes the partner's email.
 */
export function computeContactEmail(
  contactEmail: string | null,
  partnerEmail: string | null,
): string | null {
  return filledContactValue(contactEmail, partnerEmail);
}

/**
 * `_compute_contact_phone` (event_booth.py:42-46): an empty renter phone
 * takes the partner's phone.
 */
export function computeContactPhone(
  contactPhone: string | null,
  partnerPhone: string | null,
): string | null {
  return filledContactValue(contactPhone, partnerPhone);
}

/** `_compute_is_available` (event_booth.py:48-51): available state only. */
export function computeIsAvailable(state: BoothState): boolean {
  return state === 'available';
}

/**
 * `_search_is_available` (event_booth.py:53-56); null is NotImplemented.
 * Odoo ignores the searched value, so it is not an input here.
 */
export function searchIsAvailable(operator: string): BoothDomain | null {
  if (operator !== 'in' && operator !== 'not in') {
    return null;
  }
  return [['state', '=', operator === 'in' ? 'available' : 'unavailable']];
}
