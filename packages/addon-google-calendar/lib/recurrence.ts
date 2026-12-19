// Pure ports of the Odoo recurrence extensions for Google synchronization.
// Source: odoo-old/addons/google_calendar/models/calendar_recurrence_rule.py
// (pinned 67611077d3ee). ORM writes, unlinking, logging and API calls stay in
// the caller; docs/diff/google-calendar.md maps every method.

import type { OdooEventValues } from './event-odoo-values';
import type { GoogleEventPayload } from './event-google-values';
import type { OdooValues } from './event-sync';
import type { GoogleEventData } from './google-event';
import { getEventRrule, getGoogleEventId } from './google-event';
import type {
  ExistingAttendeeInput,
  GoogleAttendeeInput,
  PartnerNameUpdate,
  SyncPartnerInput,
} from './event-attendee-commands';

/**
 * The RRULE rewrite of `_google_values` (calendar_recurrence_rule.py:231-237):
 * DTSTART is not allowed by Google, UNTIL must be UTC (append Z once), and the
 * RRULE prefix is added when missing. Returns the `recurrence` list value.
 */
export function transformRruleForGoogle(rrule: string): string[] {
  let value = rrule.replace(/DTSTART:[0-9]{8}T[0-9]{1,8}\n/g, '');
  value = value.replace(/(UNTIL=\d{8}T\d{6})($|;)/g, '$1Z$2');
  return [value.includes('RRULE:') ? value : 'RRULE:' + value];
}

export interface RecurrenceOdooValues {
  readonly rrule: string | null;
  readonly googleId: string;
  readonly calendarId: number;
}

/**
 * `_odoo_values` (calendar_recurrence_rule.py:212-217): a Google recurrence is
 * stored as its RRULE, Google id and calendar.
 */
export function computeRecurrenceOdooValues(
  googleRecurrence: GoogleEventData,
  calendarId: number,
): RecurrenceOdooValues {
  return {
    rrule: getEventRrule(googleRecurrence),
    googleId: getGoogleEventId(googleRecurrence),
    calendarId,
  };
}

export interface RecurrenceGoogleValuesInput {
  readonly recurrenceId: number;
  readonly googleId: string | null;
  readonly isAllday: boolean;
  /** `event_tz`, written on the recurrence. */
  readonly eventTimezone: string | null;
  readonly hasEventUser: boolean;
  readonly dbname: string;
  readonly rrule: string;
}

export interface RecurrenceGooglePayload extends GoogleEventPayload {
  recurrence: string[];
}

/**
 * `_google_values` (calendar_recurrence_rule.py:219-244): the first event's
 * Google payload, with the recurrence id, the event timezone on timed events,
 * the RRULE and extended properties for the recurrence itself. The caller
 * returns an empty payload when there is no first event.
 */
export function computeRecurrenceGoogleValues(
  base: GoogleEventPayload,
  input: RecurrenceGoogleValuesInput,
): RecurrenceGooglePayload {
  const values: RecurrenceGooglePayload = {
    ...base,
    id: input.googleId,
    start: { ...base.start },
    end: { ...base.end },
    recurrence: transformRruleForGoogle(input.rrule),
  };
  if (!input.isAllday) {
    values.start.timeZone = input.eventTimezone || 'Etc/UTC';
    values.end.timeZone = input.eventTimezone || 'Etc/UTC';
  }
  values.extendedProperties = {
    [input.hasEventUser ? 'shared' : 'private']: {
      [`${input.dbname}_odoo_id`]: input.recurrenceId,
    },
  };
  return values;
}

export interface BaseEventTimeValues {
  readonly start: Date | null;
  readonly stop: Date | null;
  readonly allday: boolean;
}

/**
 * The time-field comparison of `_write_from_google`
 * (calendar_recurrence_rule.py:146-172): changed start, stop or all-day values
 * mean the recurrence must be rebuilt. Odoo only counts a truthy new value, so
 * a cleared field does not trigger a rebuild.
 */
export function shouldRecreateRecurrence(
  oldBaseValues: BaseEventTimeValues | null,
  newEventValues: OdooEventValues,
): boolean {
  if (!oldBaseValues) {
    return false;
  }
  const newStart = newEventValues.start ?? null;
  const newStop = newEventValues.stop ?? null;
  const newAllday = newEventValues.allday ?? false;
  const startChanged = newStart !== null && newStart.getTime() !== oldBaseValues.start?.getTime();
  const stopChanged = newStop !== null && newStop.getTime() !== oldBaseValues.stop?.getTime();
  const alldayChanged = newAllday && newAllday !== oldBaseValues.allday;
  return startChanged || stopChanged || alldayChanged;
}

/**
 * The else branch of `_write_from_google` (calendar_recurrence_rule.py:167-172):
 * time fields are not shared between events and `google_id` is dropped by
 * `_write_events`; the rest is written without re-syncing. `timeFields` is the
 * camelCase translation of `_get_time_fields() | _get_recurrent_fields()`.
 */
export function computeRecurrenceWriteValues(
  newEventValues: OdooEventValues,
  timeFields: ReadonlySet<string>,
): OdooValues {
  const entries = Object.entries(newEventValues).filter(
    ([key]) => key !== 'googleId' && !timeFields.has(key),
  );
  return { ...Object.fromEntries(entries), need_sync: false };
}

export interface RecurrenceWritePlanInput {
  readonly oldBaseValues: BaseEventTimeValues | null;
  readonly newEventValues: OdooEventValues;
  readonly timeFields: ReadonlySet<string>;
  /** Whether the parsed RRULE changed (the caller compares the rules). */
  readonly rruleChanged: boolean;
}

export interface RecurrenceWritePlan {
  readonly recreate: boolean;
  readonly applyRecurrence: boolean;
  /** The write values, null when the recurrence is recreated instead. */
  readonly writeValues: OdooValues | null;
}

/**
 * `_write_from_google` branch structure (calendar_recurrence_rule.py:146-172):
 * a time change recreates the recurrence (the old events are archived and the
 * base event rewritten), otherwise the non-time values are written. A changed
 * RRULE always reapplies the recurrence afterwards.
 */
export function planRecurrenceWrite(input: RecurrenceWritePlanInput): RecurrenceWritePlan {
  if (shouldRecreateRecurrence(input.oldBaseValues, input.newEventValues)) {
    return { recreate: true, applyRecurrence: true, writeValues: null };
  }
  return {
    recreate: false,
    applyRecurrence: input.rruleChanged,
    writeValues: computeRecurrenceWriteValues(input.newEventValues, input.timeFields),
  };
}

export interface RecurrenceAttendeeUpdateInput {
  readonly googleAttendees: readonly GoogleAttendeeInput[];
  readonly existingAttendees: readonly ExistingAttendeeInput[];
  readonly partners: readonly SyncPartnerInput[];
  readonly currentUserPartnerId: number;
  readonly organizerPartnerIds: readonly number[];
}

export interface RecurrenceAttendeeUpdatePlan {
  readonly stateUpdates: readonly { attendeeId: number; state: string | null }[];
  readonly creates: readonly { state: string | null; partnerId: number }[];
  readonly partnerUnlinks: readonly number[];
  readonly partnerNameUpdates: readonly PartnerNameUpdate[];
}

/**
 * The attendee half of `_write_from_google` (calendar_recurrence_rule.py:109-145):
 * existing attendees are matched by raw email and get the Google response
 * state; unknown attendees create an attendee on every event for a resolved
 * partner; removed attendees unlink their partner, except organizers.
 *
 * Odoo quirks preserved: the removed-email test normalizes the stored email
 * but compares it with the raw Google list and raw attendee emails.
 */
export function planRecurrenceAttendeeUpdates(
  input: RecurrenceAttendeeUpdateInput,
): RecurrenceAttendeeUpdatePlan {
  const stateUpdates: { attendeeId: number; state: string | null }[] = [];
  const creates: { state: string | null; partnerId: number }[] = [];
  const partnerUnlinks: number[] = [];
  const partnerNameUpdates: PartnerNameUpdate[] = [];
  const emails = input.googleAttendees.map((attendee) => attendee.email);
  const existingEmails = input.existingAttendees.map((attendee) => attendee.email);
  const partnersByEmail = new Map<string, SyncPartnerInput>();
  for (const partner of input.partners) {
    const key = partner.emailNormalized || partner.email;
    if (key) {
      partnersByEmail.set(key, partner);
    }
  }

  for (const googleAttendee of input.googleAttendees) {
    const attendeeEmail = googleAttendee.email;
    if (attendeeEmail && existingEmails.includes(attendeeEmail)) {
      for (const existing of input.existingAttendees) {
        if (existing.email === attendeeEmail) {
          stateUpdates.push({ attendeeId: existing.id, state: googleAttendee.responseStatus });
        }
      }
      continue;
    }
    let partner: { id: number; name: string | null } | null = null;
    if (googleAttendee.self) {
      partner = { id: input.currentUserPartnerId, name: null };
    } else if (
      googleAttendee.emailNormalized &&
      partnersByEmail.has(googleAttendee.emailNormalized)
    ) {
      partner = partnersByEmail.get(googleAttendee.emailNormalized)!;
    } else if (attendeeEmail && partnersByEmail.has(attendeeEmail)) {
      partner = partnersByEmail.get(attendeeEmail)!;
    } else {
      continue;
    }
    creates.push({ state: googleAttendee.responseStatus, partnerId: partner.id });
    if (googleAttendee.displayName && !partner.name) {
      partnerNameUpdates.push({ partnerId: partner.id, name: googleAttendee.displayName });
    }
  }

  const organizers = new Set(input.organizerPartnerIds);
  const seenEmails = new Set<string | null>();
  for (const attendee of input.existingAttendees) {
    if (seenEmails.has(attendee.email)) {
      continue;
    }
    seenEmails.add(attendee.email);
    const normalized = attendee.emailNormalized;
    if (emails.includes(normalized)) {
      continue;
    }
    for (const candidate of input.existingAttendees) {
      if (candidate.email === normalized && !organizers.has(candidate.partnerId)) {
        partnerUnlinks.push(candidate.partnerId);
      }
    }
  }
  return { stateUpdates, creates, partnerUnlinks, partnerNameUpdates };
}

export interface ShouldSyncRecurrenceInput {
  readonly needSync: boolean;
  readonly hasCalendar: boolean;
  readonly calendarGoogleSyncEnabled: boolean;
  readonly hasFirstEvent: boolean;
  readonly firstEventUserCanEdit: boolean;
}

/**
 * `_should_be_synced` (calendar_recurrence_rule.py:260-269): sync needs a
 * sync-enabled calendar, a first event and an editable event.
 */
export function shouldSyncRecurrence(input: ShouldSyncRecurrenceInput): boolean {
  if (input.hasCalendar && !input.calendarGoogleSyncEnabled) {
    return false;
  }
  if (!input.hasFirstEvent) {
    return false;
  }
  return input.needSync && input.firstEventUserCanEdit;
}

/** `_get_google_synced_fields` (calendar_recurrence_rule.py:77-79): only the rule is synced. */
export const RECURRENCE_GOOGLE_SYNCED_FIELDS: ReadonlySet<string> = new Set(['rrule']);
