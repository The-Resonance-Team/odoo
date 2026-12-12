// Pure ports of event.registration date computes and the event end date
// search domain.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee):
//   _compute_date_closed      :164-172
//   _compute_event_begin_date :181-185
//   _compute_event_end_date   :186-190
//   _search_event_end_date    :204-210
// The ORM reads, writes and the actual search stay in the caller.

import type { Domain } from '@odoo/addon-mail';

import type { RegistrationState } from './types';

export interface DateClosedValues {
  readonly dateClosed: Date | null;
  readonly state: RegistrationState;
  /** `env.cr.now()`, the transaction timestamp. */
  readonly now: Date;
}

/**
 * `_compute_date_closed` (:164-172): an unset close date becomes now when the
 * registration is done and stays null otherwise; an existing date is kept.
 */
export function computeDateClosed(values: DateClosedValues): Date | null {
  if (values.dateClosed) {
    return values.dateClosed;
  }
  return values.state === 'done' ? values.now : null;
}

/** `_compute_event_begin_date` (:181-185): the slot start, else the event start. */
export function computeEventBeginDate(
  slotStart: Date | null,
  eventBegin: Date | null,
): Date | null {
  return slotStart ?? eventBegin;
}

/** `_compute_event_end_date` (:186-190): the slot end, else the event end. */
export function computeEventEndDate(slotEnd: Date | null, eventEnd: Date | null): Date | null {
  return slotEnd ?? eventEnd;
}

/**
 * `_search_event_end_date` (:204-210): the OR of the slot end when a slot is
 * set and the event end otherwise, in prefix notation. Domain.OR of two
 * branches serializes as `| & leaf leaf & leaf leaf`.
 */
export function buildEventEndDateDomain(operator: string, value: unknown): Domain {
  return [
    '|',
    '&',
    ['event_slot_id', '!=', false],
    ['event_slot_id.end_datetime', operator, value],
    '&',
    ['event_slot_id', '=', false],
    ['event_id.date_end', operator, value],
  ];
}
