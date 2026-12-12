// Pure port of event.mail.slot._compute_scheduled_date.
// Source: odoo-old/addons/event/models/event_mail_slot.py (pinned
// 67611077d3ee)
//   _compute_scheduled_date :19-31
// The cron trigger of :29-31 is the caller's.

import { addInterval, type IntervalUnit, truncateMicroseconds } from './dates';
import type { IntervalType } from './event-mail-schedule';

export interface MailSlotScheduledDateInput {
  readonly intervalType: IntervalType;
  readonly intervalUnit: IntervalUnit;
  readonly intervalNbr: number;
  readonly startDatetime: Date | null;
  readonly endDatetime: Date | null;
}

/**
 * `_compute_scheduled_date` (:20-27): for start-based triggers the slot start,
 * otherwise its end, truncated to the second and shifted by the signed
 * interval. Null when that date is missing.
 */
export function computeMailSlotScheduledDate(input: MailSlotScheduledDateInput): Date | null {
  let date: Date | null;
  let sign: number;
  if (input.intervalType === 'before_event' || input.intervalType === 'after_event_start') {
    date = input.startDatetime;
    sign = input.intervalType === 'before_event' ? -1 : 1;
  } else {
    date = input.endDatetime;
    sign = input.intervalType === 'after_event' ? 1 : -1;
  }
  if (!date) {
    return null;
  }
  return addInterval(truncateMicroseconds(date), input.intervalUnit, sign * input.intervalNbr);
}
