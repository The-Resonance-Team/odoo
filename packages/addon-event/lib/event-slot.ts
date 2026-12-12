// Pure ports of event.slot datetimes and display name.
// Source: odoo-old/addons/event/models/event_slot.py (pinned 67611077d3ee)
//   _compute_datetimes    :72-80
//   _compute_display_name :82-104
// Locale date and time formatting (format_date, format_time) is the caller's.

import { floatToTime, naiveDate, wallToUtc } from './dates';

export interface SlotDatetimesInput {
  /** The slot day; its UTC calendar day is read. */
  readonly date: Date;
  readonly startHour: number;
  readonly endHour: number;
  /** `event_id.date_tz`. */
  readonly timeZone: string;
}

export interface SlotDatetimes {
  /** Naive UTC datetimes, like Odoo's stored fields. */
  readonly startDatetime: Date;
  readonly endDatetime: Date;
}

function combine(date: Date, hour: number): Date {
  const time = floatToTime(hour);
  return naiveDate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    time.hour,
    time.minute,
    time.second,
    time.millisecond,
  );
}

/**
 * `_compute_datetimes` (:72-80): the slot day with each hour float, read in
 * the event timezone and stored as naive UTC.
 */
export function computeSlotDatetimes(input: SlotDatetimesInput): SlotDatetimes {
  return {
    startDatetime: wallToUtc(combine(input.date, input.startHour), input.timeZone),
    endDatetime: wallToUtc(combine(input.date, input.endHour), input.timeZone),
  };
}

export interface SlotDisplayNameInput {
  /** `format_date(env, slot.date, date_format="medium")`. */
  readonly formattedDate: string;
  /** `format_time(env, float_to_time(slot.start_hour), time_format="short")`. */
  readonly formattedStart: string;
  readonly formattedEnd: string;
  readonly nameWithSeatsAvailability: boolean;
  readonly eventSeatsLimited: boolean;
  readonly eventIsMultiSlots: boolean;
  readonly seatsAvailable: number;
  /** `formatLang(env, seats_available, digits=0)`; the plain integer by default. */
  readonly formattedSeatsAvailable?: string;
}

/**
 * `_compute_display_name` (:82-104): date and time range, with the
 * availability suffix for a single-slot limited event when the context asks
 * for it.
 */
export function computeSlotDisplayName(input: SlotDisplayNameInput): string {
  const name = `${input.formattedDate}, ${input.formattedStart} - ${input.formattedEnd}`;
  if (!input.nameWithSeatsAvailability || !input.eventSeatsLimited || input.eventIsMultiSlots) {
    return name;
  }
  if (!input.seatsAvailable) {
    return `${name} (Sold out)`;
  }
  const count = input.formattedSeatsAvailable ?? String(input.seatsAvailable);
  return `${name} (${count} seats remaining)`;
}
