// The week window and search parameters used to fetch Google working-location
// events: the pure parts of Odoo 20
// hr_calendar_google/models/res_users.py. The Google Calendar service, the
// OAuth token and the HTTP error handling are caller-supplied.

import { addDays, pythonModulo, weekdayIndex } from './iso-date';

/** The week window: its first day and the day after its last day. */
export interface WeekRange {
  readonly weekStart: string;
  readonly weekEnd: string;
}

/** The Google Calendar events.list parameters of `_fetch_week_gevents`. */
export interface WorkingLocationSearchParams {
  readonly timeMin: string;
  readonly timeMax: string;
  readonly eventTypes: readonly ['workingLocation'];
  readonly singleEvents: true;
}

/**
 * Odoo's language week start as a weekday index: `res.lang.week_start` is
 * '1' (Monday) to '7' (Sunday) and defaults to '7' when unset.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/res_users.py:24
 * (`int(lang.week_start or '7') - 1`).
 */
export function normalizeLangWeekStart(weekStart: string | number | null | undefined): number {
  const value = Number(weekStart || '7');
  if (Number.isNaN(value)) {
    throw new RangeError(`Invalid week start: ${weekStart}`);
  }
  return value - 1;
}

/**
 * The current week around `today` for a weekday start (0 is Monday, as
 * returned by `normalizeLangWeekStart`): the start moves back to the previous
 * week start and the end is seven days later.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/res_users.py:17,
 * :26-28.
 */
export function computeWeekRange(today: string, weekStart: number): WeekRange {
  const daysToSubtract = pythonModulo(weekdayIndex(today) - weekStart, 7);
  const weekStartDate = addDays(today, -daysToSubtract);
  return { weekStart: weekStartDate, weekEnd: addDays(weekStartDate, 7) };
}

/**
 * The `get_events` search parameters: the week's midnight-to-midnight window
 * (serialized with a trailing `Z` like Odoo's naive `isoformat()`),
 * working-location events only, single events.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/res_users.py:33-40.
 */
export function buildWorkingLocationSearchParams(range: WeekRange): WorkingLocationSearchParams {
  return {
    timeMin: `${range.weekStart}T00:00:00Z`,
    timeMax: `${range.weekEnd}T00:00:00Z`,
    eventTypes: ['workingLocation'],
    singleEvents: true,
  };
}
