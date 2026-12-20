// Pure ports of event.track time computes.
// Source: odoo-old/addons/website_event_track/models/event_track.py
// (pinned 67611077d3ee):
//   _compute_date             :286-293
//   _inverse_date             :295-298
//   _compute_end_date         :300-307
//   _inverse_end_date         :309-313
//   _compute_track_time_data  :395-417
//   _compute_cta_time_data    :419-436
//   _compute_field_is_one_day :438-452
// Datetimes are Date instants; Odoo's naive datetimes are UTC. The ORM
// compute/inverse scheduling and the `duration` field default (0.5) stay with
// the caller except in `planTrackDateValues`, which models the resolution
// Odoo's own test observes.
import { calendarDayInTimeZone } from './time-zone';

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

/**
 * `_compute_date` (:286-293): the start is the end minus `duration` hours,
 * false without an end.
 */
export function computeTrackDate(dateEnd: Date | null, duration: number | null): Date | null {
  if (!dateEnd) return null;
  return new Date(dateEnd.getTime() - MINUTE_MS * 60 * (duration ?? 0));
}

/** `_inverse_date` (:295-298): duration in hours when both dates are set. */
export function inverseTrackDate(date: Date | null, dateEnd: Date | null): number | null {
  if (!date || !dateEnd) return null;
  return (dateEnd.getTime() - date.getTime()) / HOUR_MS;
}

/** `_compute_end_date` (:300-307): the end is the start plus `duration` hours. */
export function computeTrackEndDate(date: Date | null, duration: number | null): Date | null {
  if (!date) return null;
  return new Date(date.getTime() + MINUTE_MS * 60 * (duration ?? 0));
}

/** `_inverse_end_date` (:309-313): duration in hours when both dates are set. */
export function inverseTrackEndDate(date: Date | null, dateEnd: Date | null): number | null {
  if (!date || !dateEnd) return null;
  return (dateEnd.getTime() - date.getTime()) / HOUR_MS;
}

export interface TrackDateInput {
  readonly date?: Date | null;
  readonly dateEnd?: Date | null;
  /** undefined means the Odoo field default (0.5); null is Odoo's False (0). */
  readonly duration?: number | null;
}

export interface TrackDateValues {
  readonly date: Date | null;
  readonly dateEnd: Date | null;
  readonly duration: number;
}

/**
 * The create-time resolution of `date`, `date_end` and `duration` that Odoo's
 * `test_track_duration` (tests/test_track_internals.py:23-93) observes: an
 * explicitly set start and end win and recompute the duration through the
 * inverse; otherwise the missing date is computed from the other and the
 * duration (default 0.5, False is 0).
 */
export function planTrackDateValues(input: TrackDateInput): TrackDateValues {
  const date = input.date ?? null;
  const dateEnd = input.dateEnd ?? null;
  let duration = input.duration === undefined ? 0.5 : (input.duration ?? 0);
  if (date && dateEnd) {
    duration = (dateEnd.getTime() - date.getTime()) / HOUR_MS;
    return { date, dateEnd, duration };
  }
  if (date) return { date, dateEnd: computeTrackEndDate(date, duration), duration };
  if (dateEnd) return { date: computeTrackDate(dateEnd, duration), dateEnd, duration };
  return { date: null, dateEnd: null, duration };
}

export interface TrackTimeInput {
  readonly now: Date;
  readonly date: Date | null;
  readonly dateEnd: Date | null;
}

export interface TrackTimeData {
  readonly isTrackLive: boolean;
  readonly isTrackSoon: boolean;
  readonly isTrackToday: boolean;
  readonly isTrackUpcoming: boolean;
  readonly isTrackDone: boolean;
  readonly trackStartRelative: number;
  readonly trackStartRemaining: number;
}

function truncatedToSecond(instant: Date): Date {
  return new Date(Math.floor(instant.getTime() / 1000) * 1000);
}

/**
 * `_compute_track_time_data` (:395-417): live is `begin <= now < end`; soon is
 * less than 30 minutes before the start; today compares the UTC days; upcoming
 * is a future start and done is a past end. `track_start_relative` is seconds
 * to the start (or since it) and `track_start_remaining` is zero once started.
 */
export function computeTrackTimeData({ now, date, dateEnd }: TrackTimeInput): TrackTimeData {
  const nowUtc = truncatedToSecond(now);
  if (!date || !dateEnd) {
    return {
      isTrackLive: false,
      isTrackSoon: false,
      isTrackToday: false,
      isTrackUpcoming: false,
      isTrackDone: false,
      trackStartRelative: 0,
      trackStartRemaining: 0,
    };
  }
  const isTrackLive = date <= nowUtc && nowUtc < dateEnd;
  const isTrackSoon = date > nowUtc ? (date.getTime() - nowUtc.getTime()) / 1000 < 30 * 60 : false;
  const isTrackToday =
    date.getUTCFullYear() === nowUtc.getUTCFullYear() &&
    date.getUTCMonth() === nowUtc.getUTCMonth() &&
    date.getUTCDate() === nowUtc.getUTCDate();
  const isTrackUpcoming = date > nowUtc;
  const isTrackDone = dateEnd <= nowUtc;
  if (date >= nowUtc) {
    const relative = Math.trunc((date.getTime() - nowUtc.getTime()) / 1000);
    return {
      isTrackLive,
      isTrackSoon,
      isTrackToday,
      isTrackUpcoming,
      isTrackDone,
      trackStartRelative: relative,
      trackStartRemaining: relative,
    };
  }
  const relative = Math.trunc((nowUtc.getTime() - date.getTime()) / 1000);
  return {
    isTrackLive,
    isTrackSoon,
    isTrackToday,
    isTrackUpcoming,
    isTrackDone,
    trackStartRelative: relative,
    trackStartRemaining: 0,
  };
}

export interface CtaTimeInput {
  readonly now: Date;
  readonly date: Date | null;
  readonly dateEnd: Date | null;
  readonly websiteCta: boolean;
  readonly websiteCtaDelay: number | null;
}

export interface CtaTimeData {
  readonly isWebsiteCtaLive: boolean;
  readonly websiteCtaStartRemaining: number;
}

/**
 * `_compute_cta_time_data` (:419-436): without a CTA both values are false.
 * The CTA opens `website_cta_delay` minutes after the track start and closes
 * at the track end (both comparisons inclusive); the remaining seconds are
 * zero once it opened. A missing track date is a caller error in Odoo.
 */
export function computeCtaTimeData({
  now,
  date,
  dateEnd,
  websiteCta,
  websiteCtaDelay,
}: CtaTimeInput): CtaTimeData {
  const nowUtc = truncatedToSecond(now);
  if (!websiteCta || !date || !dateEnd) {
    return { isWebsiteCtaLive: false, websiteCtaStartRemaining: 0 };
  }
  const dateBegin = new Date(date.getTime() + MINUTE_MS * (websiteCtaDelay ?? 0));
  const isWebsiteCtaLive = dateBegin <= nowUtc && nowUtc <= dateEnd;
  const websiteCtaStartRemaining =
    dateBegin >= nowUtc ? Math.trunc((dateBegin.getTime() - nowUtc.getTime()) / 1000) : 0;
  return { isWebsiteCtaLive, websiteCtaStartRemaining };
}

export interface OneDayInput {
  readonly date: Date | null;
  readonly dateEnd: Date | null;
  readonly eventDateTz: string | null;
}

/**
 * `_compute_field_is_one_day` (:438-452): both datetimes are read in the event
 * timezone, so a talk can begin late and finish early on another timezone's
 * clock yet still be one day. False when either date is missing.
 */
export function computeTrackIsOneDay({ date, dateEnd, eventDateTz }: OneDayInput): boolean {
  if (!date || !dateEnd) return false;
  const timeZone = eventDateTz || 'UTC';
  const begin = calendarDayInTimeZone(date, timeZone);
  const end = calendarDayInTimeZone(dateEnd, timeZone);
  return begin.year === end.year && begin.month === end.month && begin.day === end.day;
}
