// Pure ports of mail.activity state computes.
// Source: odoo-old/addons/mail/models/mail_activity.py
//   _compute_state           :187-192
//   _compute_state_from_date :236-249

import { type CalendarDate, daysBetween, getCalendarDateInTimeZone } from './calendar-date';

export type ActivityState = 'overdue' | 'today' | 'planned' | 'done';

export interface StateFromDateInput {
  readonly dateDeadline: CalendarDate;
  /** The instant standing in for `datetime.now()`. */
  readonly now: Date;
  /** `user_tz`, an IANA timezone; null or unset means no timezone (UTC). */
  readonly timeZone?: string | null;
}

/**
 * `_compute_state_from_date` (mail_activity.py:236-249): today, overdue or
 * planned by comparing the deadline with today's date in the user timezone.
 */
export function computeStateFromDate(input: StateFromDateInput): ActivityState {
  const today = getCalendarDateInTimeZone(input.now, input.timeZone);
  const diff = daysBetween(today, input.dateDeadline);
  if (diff === 0) {
    return 'today';
  }
  if (diff < 0) {
    return 'overdue';
  }
  return 'planned';
}

export interface StateInput {
  readonly active: boolean;
  /** `date_deadline`; Odoo assigns no state when it is unset. */
  readonly dateDeadline: CalendarDate | null;
  /** The instant standing in for `datetime.now()`. */
  readonly now: Date;
  /** `user_tz`, an IANA timezone; null or unset means no timezone (UTC). */
  readonly timeZone?: string | null;
}

/**
 * `_compute_state` (mail_activity.py:187-192): an archived activity is done;
 * an active one is judged from its deadline in the assignee's timezone.
 * Returns null where Odoo leaves the state unassigned (no deadline).
 */
export function computeState(input: StateInput): ActivityState | null {
  if (!input.dateDeadline) {
    return null;
  }
  if (!input.active) {
    return 'done';
  }
  return computeStateFromDate({
    dateDeadline: input.dateDeadline,
    now: input.now,
    timeZone: input.timeZone,
  });
}
