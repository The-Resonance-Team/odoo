// Pure ports of the Google event to Odoo values normalization.
// Source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _odoo_values :174-253 (pinned 67611077d3ee).
// The ORM writes, searches and html sanitizer stay in the caller;
// docs/diff/google-calendar.md maps the method.

import { addDays, atHour, parseGoogleDate, parseGoogleDateTime } from './datetime';
import type { AttendeeCommand, PartnerCommand, ReminderPlan } from './event-attendee-commands';
import {
  getMeetingUrl,
  getGoogleEventId,
  isAvailable,
  isCancelled,
  isRecurrence,
  isRecurrenceFollower,
  isRecurrent,
  type GoogleEventData,
} from './google-event';

export interface GoogleEventTimes {
  /** Naive-UTC start; all-day events start at 08:00. */
  readonly start: Date;
  /** Naive-UTC stop; all-day events end at 18:00 of their last day. */
  readonly stop: Date;
  readonly allday: boolean;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * The time conversion of `_odoo_values` (calendar_event.py:225-253):
 * dateTime values are parsed and converted to naive UTC; date values become an
 * 08:00 start and an 18:00 stop (end date is exclusive, with the legacy
 * fallback when an old event has an inclusive end).
 */
export function computeGoogleEventTimes(startValue: unknown, endValue: unknown): GoogleEventTimes {
  const start = asRecord(startValue) ?? {};
  const end = asRecord(endValue) ?? {};
  if (start.dateTime) {
    return {
      start: parseGoogleDateTime(String(start.dateTime)),
      stop: parseGoogleDateTime(String(end.dateTime)),
      allday: false,
    };
  }
  const startDate = parseGoogleDate(String(start.date));
  let stop = atHour(addDays(parseGoogleDate(String(end.date)), -1), 18);
  if (stop < startDate) {
    stop = atHour(parseGoogleDate(String(end.date)), 18);
  }
  return { start: atHour(startDate, 8), stop, allday: true };
}

export interface RelatedEventTimes {
  readonly exists: boolean;
  readonly name: string | null;
  readonly start: Date | null;
  readonly stop: Date | null;
}

export interface OdooEventCalendarInput {
  readonly id: number;
  readonly isPrimary: boolean;
  readonly ownerId: number | null;
  /** `calendar.calendar_user_ids.filtered(lambda u: u.is_primary)` is non-empty. */
  readonly hasPrimaryCalendarUser: boolean;
  /** `calendar.get_google_path()`. */
  readonly googlePath: string | null;
}

export interface OdooEventValuesInput {
  readonly googleEvent: GoogleEventData;
  readonly calendar: OdooEventCalendarInput;
  readonly relatedEvent: RelatedEventTimes | null;
  /** `google_event.owner(env)`, an id or null. */
  readonly ownerId: number | null;
  readonly currentUserId: number;
  /** The commands planned by `planAttendeeCommands`. */
  readonly attendeeIds: readonly AttendeeCommand[];
  readonly partnerIds: readonly PartnerCommand[];
  /** The links planned by `planReminderCommands`. */
  readonly alarmIds: readonly ReminderPlan[];
  /** `tools.html_sanitize`; identity when omitted (the sanitizer is the caller's). */
  readonly sanitizeHtml?: (html: string) => string;
}

export interface OdooEventValues {
  readonly active?: false;
  readonly name?: string;
  readonly description?: string | null;
  readonly location?: string | null;
  readonly privacy?: string | null;
  readonly attendeeIds?: readonly AttendeeCommand[];
  readonly partnerIds?: readonly PartnerCommand[];
  readonly alarmIds?: readonly ReminderPlan[];
  readonly recurrency?: boolean;
  readonly videocallLocation?: string;
  readonly showAs?: 'free' | 'busy';
  readonly guestsReadonly?: boolean;
  readonly userId?: number | null;
  readonly calendarId?: number;
  readonly lastGoogleCalendarSyncPath?: string | null;
  readonly googleId?: string;
  readonly followRecurrence?: boolean;
  readonly allday?: boolean;
  readonly start?: Date;
  readonly stop?: Date;
}

/**
 * `_odoo_values` (calendar_event.py:174-253): the values written when an event
 * (or recurrence base event) is created or updated from Google. A cancelled
 * Google event only archives the Odoo record.
 */
export function computeOdooEventValues(input: OdooEventValuesInput): OdooEventValues {
  const { googleEvent, calendar, relatedEvent, ownerId, currentUserId } = input;
  if (isCancelled(googleEvent)) {
    return { active: false };
  }
  const sanitize = input.sanitizeHtml ?? ((html: string) => html);
  const times = computeGoogleEventTimes(googleEvent.start, googleEvent.end);
  const recurrence = isRecurrence(googleEvent);
  const recurrent = isRecurrent(googleEvent);
  const summary = typeof googleEvent.summary === 'string' ? googleEvent.summary : null;
  const relatedName = relatedEvent?.exists ? relatedEvent.name : null;

  const values: {
    name: string;
    description: string | null;
    location: string | null;
    privacy: string | null;
    attendeeIds: readonly AttendeeCommand[];
    partnerIds: readonly PartnerCommand[];
    alarmIds: readonly ReminderPlan[];
    recurrency: boolean;
    showAs: 'free' | 'busy';
    guestsReadonly: boolean;
    allday: boolean;
    userId?: number | null;
    calendarId?: number;
    lastGoogleCalendarSyncPath?: string | null;
    googleId?: string;
    followRecurrence?: boolean;
    videocallLocation?: string;
    start?: Date;
    stop?: Date;
  } = {
    name: summary || relatedName || '(No title)',
    description:
      typeof googleEvent.description === 'string' && googleEvent.description
        ? sanitize(googleEvent.description)
        : null,
    location: typeof googleEvent.location === 'string' ? googleEvent.location : null,
    privacy:
      typeof googleEvent.visibility === 'string' && googleEvent.visibility
        ? googleEvent.visibility
        : null,
    attendeeIds: input.attendeeIds,
    partnerIds: input.partnerIds,
    alarmIds: input.alarmIds,
    recurrency: recurrent,
    showAs: isAvailable(googleEvent) ? 'free' : 'busy',
    guestsReadonly: !googleEvent.guestsCanModify,
    allday: times.allday,
  };

  const meetingUrl = getMeetingUrl(googleEvent);
  if (meetingUrl) {
    values.videocallLocation = meetingUrl;
  }

  if (ownerId != null) {
    values.userId = ownerId;
  } else if (!calendar.hasPrimaryCalendarUser && calendar.ownerId != null) {
    // A secondary calendar assigns its owner.
    values.userId = calendar.ownerId;
  } else if (!relatedEvent?.exists && !recurrent) {
    // Prevent the default env.user assignment on new non-recurrent events.
    values.userId = null;
  }

  if (!calendar.isPrimary || currentUserId === ownerId) {
    values.calendarId = calendar.id;
    values.lastGoogleCalendarSyncPath = calendar.googlePath;
  }
  if (!recurrence) {
    values.googleId = getGoogleEventId(googleEvent);
  }
  if (recurrent && !recurrence) {
    values.followRecurrence = isRecurrenceFollower(googleEvent);
  }
  const relatedStart = relatedEvent?.exists ? relatedEvent.start : null;
  const relatedStop = relatedEvent?.exists ? relatedEvent.stop : null;
  if (relatedStart?.getTime() !== times.start.getTime()) {
    values.start = times.start;
  }
  if (relatedStop?.getTime() !== times.stop.getTime()) {
    values.stop = times.stop;
  }
  return values;
}
