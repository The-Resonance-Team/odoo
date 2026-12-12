// Pure ports of Odoo 20 calendar.recurrence RRULE parsing and UNTIL
// resolution. Source: odoo-old/addons/calendar/models/calendar_recurrence.py
// (pinned 67611077d3ee). dateutil's rrule object is not reproduced; the
// parsed fields Odoo reads back from it are. docs/diff/calendar.md maps the
// methods.

import type { CalendarDate } from '@odoo/addon-mail';

import type {
  EndType,
  MonthBy,
  RruleFreq,
  RruleType,
  RruleWeekday,
  WeekdayKey,
  WeekdaySelection,
} from './calendar-recurrence';
import {
  RRULE_WEEKDAYS_BY_INDEX,
  WEEKDAY_SELECTION_BY_INDEX,
  freqToSelect,
  weekdayToField,
} from './calendar-recurrence';
import { wallParts } from './datetime';

export interface ParsedRrule {
  readonly rruleType: RruleType;
  readonly count: number | null;
  readonly interval: number;
  readonly until: Date | null;
  /** True when UNTIL ended in Z, i.e. Odoo's `until.tzinfo` is set. */
  readonly untilIsUtc: boolean;
  /** Only set when BYDAY has plain weekdays, like Odoo's written values. */
  readonly weekdayFlags: Readonly<Record<WeekdayKey, boolean>> | null;
  readonly weekday: WeekdaySelection | null;
  readonly byday: string | null;
  /** Only set by a positioned BYDAY or a monthly BYMONTHDAY. */
  readonly monthBy: MonthBy | null;
  readonly day: number | null;
  readonly endType: EndType;
}

/** Strip X- RRULE extensions exactly like `_rrule_parse` (:398-405). */
function stripRruleExtensions(ruleStr: string): string {
  return ruleStr
    .replace(/;?X-[-\w]+=[^;:]*/g, '')
    .split(':;')
    .join(':')
    .replace(/^[:;]+/, '');
}

function parseUntil(value: string): { date: Date; isUtc: boolean } | null {
  let match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(value);
  if (match) {
    return {
      date: new Date(
        Date.UTC(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          Number(match[4]),
          Number(match[5]),
          Number(match[6]),
        ),
      ),
      isUtc: Boolean(match[7]),
    };
  }
  match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (match) {
    return {
      date: new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))),
      isUtc: false,
    };
  }
  match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    return {
      date: new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))),
      isUtc: false,
    };
  }
  return null;
}

/**
 * `_rrule_parse` (:398-446): the recurrence fields dateutil reads back from an
 * RRULE string. Only FREQ, COUNT, INTERVAL, UNTIL, BYDAY and BYMONTHDAY are
 * interpreted; other RRULE parts are ignored (see the ledger).
 */
export function parseRrule(ruleStr: string): ParsedRrule {
  const cleaned = stripRruleExtensions(ruleStr).replace(/^RRULE[^:]*:/i, '');
  const parts = cleaned.split(';').filter(Boolean);

  let rruleType: RruleType | null = null;
  let count: number | null = null;
  let interval = 1;
  let until: Date | null = null;
  let untilIsUtc = false;
  const byWeekdays: number[] = [];
  const byNWeekdays: [number, number][] = [];
  const byMonthDays: number[] = [];

  for (const part of parts) {
    const [rawKey, rawValue] = part.split('=');
    const key = (rawKey ?? '').toUpperCase();
    const value = rawValue ?? '';
    if (key === 'FREQ') {
      const freq = freqToSelect(value.toUpperCase() as RruleFreq);
      if (!freq) throw new Error(`unsupported RRULE frequency ${value}`);
      rruleType = freq;
    } else if (key === 'COUNT') {
      count = Number(value);
    } else if (key === 'INTERVAL') {
      interval = Number(value);
    } else if (key === 'UNTIL') {
      const parsed = parseUntil(value);
      if (parsed) {
        until = parsed.date;
        untilIsUtc = parsed.isUtc;
      }
    } else if (key === 'BYDAY') {
      for (const token of value.split(',')) {
        const match = /^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/.exec(token.toUpperCase());
        if (!match) continue;
        const weekdayIndex = RRULE_WEEKDAYS_BY_INDEX.indexOf(match[2] as RruleWeekday);
        if (match[1]) {
          byNWeekdays.push([weekdayIndex, Number(match[1])]);
        } else {
          byWeekdays.push(weekdayIndex);
        }
      }
    } else if (key === 'BYMONTHDAY') {
      for (const token of value.split(',')) {
        const day = Number(token);
        if (!Number.isNaN(day)) byMonthDays.push(day);
      }
    }
  }

  if (rruleType == null) {
    throw new Error(`unsupported RRULE without a known FREQ: ${ruleStr}`);
  }

  let weekdayFlags: Record<WeekdayKey, boolean> | null = null;
  let weekday: WeekdaySelection | null = null;
  let byday: string | null = null;
  let monthBy: MonthBy | null = null;

  if (byWeekdays.length > 0) {
    weekdayFlags = {
      mon: false,
      tue: false,
      wed: false,
      thu: false,
      fri: false,
      sat: false,
      sun: false,
    };
    for (const index of byWeekdays) {
      const key = weekdayToField(index);
      if (key) weekdayFlags[key] = true;
    }
    rruleType = 'weekly';
  }
  if (byNWeekdays.length > 0) {
    const [index, n] = byNWeekdays[0]!;
    weekday = WEEKDAY_SELECTION_BY_INDEX[index] ?? null;
    byday = String(n);
    monthBy = 'day';
    rruleType = 'monthly';
  }
  if (byMonthDays.length > 0 && rruleType === 'monthly') {
    monthBy = 'date';
  }

  return {
    rruleType,
    count,
    interval,
    until,
    untilIsUtc,
    weekdayFlags,
    weekday,
    byday,
    monthBy,
    day: monthBy === 'date' ? byMonthDays[0]! : null,
    endType: until ? 'end_date' : count ? 'count' : 'forever',
  };
}

/**
 * `_inverse_rrule`'s UNTIL conversion (:218-226): a UTC-aware UNTIL is
 * converted to the recurrence timezone before its date is stored; a naive
 * UNTIL (or a date-only one) keeps its date.
 */
export function computeUntilDate(until: Date, untilIsUtc: boolean, timeZone: string): CalendarDate {
  if (!untilIsUtc) {
    return until.toISOString().slice(0, 10);
  }
  const [year, month, day] = wallParts(until, timeZone);
  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
