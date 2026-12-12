// Pure ports of Odoo 20 calendar.recurrence rules and names.
// Source: odoo-old/addons/calendar/models/calendar_recurrence.py (pinned
// 67611077d3ee). Recordsets, ORM compute/store wiring, dateutil rrule objects
// and DML stay in the caller; docs/diff/calendar.md maps every method.

import type { CalendarDate } from '@odoo/addon-mail';

/** `MAX_RECURRENT_EVENT` (:17): the hard cap on generated occurrences. */
export const MAX_RECURRENT_EVENT = 720;

export type RruleType = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type RruleFreq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type EndType = 'count' | 'end_date' | 'forever';
export type MonthBy = 'date' | 'day';
/** dateutil weekday codes, Monday first. */
export type RruleWeekday = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU';
export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type WeekdaySelection = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

/** `RRULE_WEEKDAYS` (:43): selection value to dateutil code. */
export const RRULE_WEEKDAYS: Readonly<Record<WeekdaySelection, RruleWeekday>> = {
  SUN: 'SU',
  MON: 'MO',
  TUE: 'TU',
  WED: 'WE',
  THU: 'TH',
  FRI: 'FR',
  SAT: 'SA',
};

/** Field order used by `_get_week_days` (:567-582), Monday first. */
export const WEEKDAY_KEYS: readonly WeekdayKey[] = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
];
/** dateutil weekday index (0 = Monday) to code. */
export const RRULE_WEEKDAYS_BY_INDEX: readonly RruleWeekday[] = [
  'MO',
  'TU',
  'WE',
  'TH',
  'FR',
  'SA',
  'SU',
];
/** dateutil weekday index to the `weekday` selection value. */
export const WEEKDAY_SELECTION_BY_INDEX: readonly WeekdaySelection[] = [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
];

const FREQ_TO_RRULE: Readonly<Record<RruleType, RruleFreq>> = {
  daily: 'DAILY',
  weekly: 'WEEKLY',
  monthly: 'MONTHLY',
  yearly: 'YEARLY',
};
const RRULE_TO_FREQ: Readonly<Record<RruleFreq, RruleType>> = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
};

/** `freq_to_rrule` (:85-86): selection value to dateutil frequency. */
export function freqToRrule(freq: RruleType): RruleFreq {
  return FREQ_TO_RRULE[freq];
}

/** `freq_to_select` (:81-82): dateutil frequency to selection value. */
export function freqToSelect(freq: RruleFreq): RruleType {
  return RRULE_TO_FREQ[freq];
}

/** `weekday_to_field` (:89-90): dateutil weekday index (0 = Monday) to field name. */
export function weekdayToField(weekdayIndex: number): WeekdayKey | null {
  return WEEKDAY_KEYS[weekdayIndex] ?? null;
}

/** `_get_week_days` (:567-582): the selected weekdays as dateutil codes, Monday first. */
export function computeWeekDays(weekdays: Readonly<Record<WeekdayKey, boolean>>): RruleWeekday[] {
  return WEEKDAY_KEYS.flatMap((key, index) =>
    weekdays[key] ? [RRULE_WEEKDAYS[WEEKDAY_SELECTION_BY_INDEX[index]!]!] : [],
  );
}

const DEFAULT_WEEKDAY_LABELS: Readonly<Record<WeekdaySelection, string>> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
  SUN: 'Sunday',
};
const DEFAULT_BYDAY_LABELS: Readonly<Record<string, string>> = {
  '1': 'First',
  '2': 'Second',
  '3': 'Third',
  '4': 'Fourth',
  '-1': 'Last',
};

export interface RecurrenceNameInput {
  readonly rruleType: RruleType | null;
  readonly interval: number;
  readonly endType: EndType | null;
  readonly count: number;
  /** `until`, a calendar date; null when unset. */
  readonly until: CalendarDate | null;
  readonly weekdays: Readonly<Record<WeekdayKey, boolean>>;
  readonly monthBy: MonthBy;
  readonly day: number;
  readonly weekday: WeekdaySelection | null;
  readonly byday: string | null;
  /** Translated `weekday` selection labels; English when omitted. */
  readonly weekdayLabels?: Partial<Record<WeekdaySelection, string>>;
  /** Translated `byday` selection labels; English when omitted. */
  readonly bydayLabels?: Partial<Record<string, string>>;
}

/**
 * `get_recurrence_name` (:187-196) with its four helpers
 * (`_get_daily_recurrence_name` :137-143, `_get_weekly_recurrence_name`
 * :144-160, `_get_monthly_recurrence_name` :161-179,
 * `_get_yearly_recurrence_name` :180-186). Returns null where Odoo returns None
 * (no `rrule_type`).
 */
export function computeRecurrenceName(input: RecurrenceNameInput): string | null {
  const { interval, endType, count, until } = input;
  if (input.rruleType === 'daily') {
    if (endType === 'count') return `Every ${interval} Days for ${count} events`;
    if (endType === 'end_date') return `Every ${interval} Days until ${until}`;
    return `Every ${interval} Days`;
  }
  if (input.rruleType === 'weekly') {
    const labels = { ...DEFAULT_WEEKDAY_LABELS, ...input.weekdayLabels };
    const days = computeWeekDays(input.weekdays)
      .map(
        (code) => labels[WEEKDAY_SELECTION_BY_INDEX[RRULE_WEEKDAYS_BY_INDEX.indexOf(code)]] ?? '',
      )
      .join(', ');
    if (endType === 'count') return `Every ${interval} Weeks on ${days} for ${count} events`;
    if (endType === 'end_date') return `Every ${interval} Weeks on ${days} until ${until}`;
    return `Every ${interval} Weeks on ${days}`;
  }
  if (input.rruleType === 'monthly') {
    if (input.monthBy === 'day') {
      const weekdayLabels = { ...DEFAULT_WEEKDAY_LABELS, ...input.weekdayLabels };
      const bydayLabels = { ...DEFAULT_BYDAY_LABELS, ...input.bydayLabels };
      const position = input.byday == null ? '' : (bydayLabels[input.byday] ?? '');
      const weekday = input.weekday == null ? '' : (weekdayLabels[input.weekday] ?? '');
      if (endType === 'count')
        return `Every ${interval} Months on the ${position} ${weekday} for ${count} events`;
      if (endType === 'end_date')
        return `Every ${interval} Months on the ${position} ${weekday} until ${until}`;
      return `Every ${interval} Months on the ${position} ${weekday}`;
    }
    if (endType === 'count') return `Every ${interval} Months day ${input.day} for ${count} events`;
    if (endType === 'end_date') return `Every ${interval} Months day ${input.day} until ${until}`;
    return `Every ${interval} Months day ${input.day}`;
  }
  if (input.rruleType === 'yearly') {
    if (endType === 'count') return `Every ${interval} Years for ${count} events`;
    if (endType === 'end_date') return `Every ${interval} Years until ${until}`;
    return `Every ${interval} Years`;
  }
  return null;
}

/**
 * `_is_allday` (:584-588): an event counts +1 when all-day and -1 otherwise;
 * the majority wins and a tie counts as all-day.
 */
export function computeIsAllDay(events: readonly { readonly allday: boolean }[]): boolean {
  let score = 0;
  for (const event of events) {
    score += event.allday ? 1 : -1;
  }
  return score >= 0;
}
