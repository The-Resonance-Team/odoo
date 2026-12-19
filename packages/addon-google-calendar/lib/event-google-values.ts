// Pure ports of the Odoo event to Google API payload.
// Source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _google_values :360-441 (pinned 67611077d3ee).
// Configuration parameters, the customer description, attendees and alarms
// are inputs; the API call stays in the caller;
// docs/diff/google-calendar.md maps the method.

import { addDays, formatDate, formatIsoWithUtcOffset } from './datetime';

export interface GoogleEventAlarmInput {
  readonly id: number;
  readonly alarmType: string;
  readonly durationMinutes: number;
}

export interface GoogleEventAttendeeInput {
  readonly emailNormalized: string | null;
  readonly state: string | null;
}

export interface GoogleEventSourceInput {
  readonly id: number;
  readonly googleId: string | null;
  readonly name: string;
  /** `_get_customer_description()`. */
  readonly description: string | null;
  readonly location: string | null;
  readonly allday: boolean;
  /** Naive-UTC start. */
  readonly start: Date;
  /** Naive-UTC stop. */
  readonly stop: Date;
  readonly guestsReadonly: boolean;
  readonly privacy: string | null;
  readonly showAs: string | null;
  readonly active: boolean;
  readonly videocallLocation: string | null;
  readonly userId: number | null;
  readonly userEmail: string | null;
  readonly attendees: readonly GoogleEventAttendeeInput[];
  readonly alarms: readonly GoogleEventAlarmInput[];
}

export interface GoogleEventValuesInput {
  readonly event: GoogleEventSourceInput;
  readonly currentUserId: number;
  readonly currentUserEmail: string | null;
  readonly dbname: string;
  /** `google_calendar.disable_auto_videocall_link`. */
  readonly disableAutoVideocallLink: boolean;
  /** The organizer has a Google Calendar token. */
  readonly ownerHasGoogleToken: boolean;
  /** `uuid4().hex` for Google's conference create request. */
  readonly conferenceRequestId: string;
}

export interface GoogleEventTimePayload {
  date: string | null;
  dateTime: string | null;
  timeZone?: string;
}

export interface GoogleEventPayload {
  id: string | null;
  start: GoogleEventTimePayload;
  end: GoogleEventTimePayload;
  summary: string;
  description: string | null;
  location: string;
  guestsCanModify: boolean;
  organizer: { email: string | null; self: boolean };
  attendees: { email: string; responseStatus: string }[];
  extendedProperties: {
    shared?: Record<string, number>;
    private?: Record<string, number>;
  };
  reminders: {
    overrides: { method: 'email' | 'popup'; minutes: number }[];
    useDefault: false;
  };
  conferenceData?: { createRequest: { requestId: string } } | null;
  visibility?: string;
  transparency?: 'opaque' | 'transparent';
  status?: 'cancelled';
}

/**
 * `_google_values` (calendar_event.py:360-441): the Google event resource.
 *
 * All-day events carry only `date` (end exclusive, one day after the stop
 * date) and timed events only `dateTime` (UTC with an explicit offset), so
 * that Google may switch an event between both shapes. Only the first five
 * alarms (by id) are sent. Extended properties carry the Odoo id in the shared
 * block, or the private block when the event has no organizer; a foreign
 * organizer without a Google token is recorded as owner id.
 */
export function computeGoogleEventValues(input: GoogleEventValuesInput): GoogleEventPayload {
  const { event } = input;
  const start: GoogleEventTimePayload = { date: null, dateTime: null };
  const end: GoogleEventTimePayload = { date: null, dateTime: null };
  if (event.allday) {
    start.date = formatDate(event.start);
    end.date = formatDate(addDays(event.stop, 1));
  } else {
    start.dateTime = formatIsoWithUtcOffset(event.start);
    end.dateTime = formatIsoWithUtcOffset(event.stop);
  }

  const reminders = [...event.alarms]
    .sort((left, right) => left.id - right.id)
    .slice(0, 5)
    .map((alarm) => ({
      method: (alarm.alarmType === 'email' ? 'email' : 'popup') as 'email' | 'popup',
      minutes: alarm.durationMinutes,
    }));

  const attendees = event.attendees
    .filter((attendee): attendee is GoogleEventAttendeeInput & { emailNormalized: string } =>
      Boolean(attendee.emailNormalized),
    )
    .map((attendee) => ({
      email: attendee.emailNormalized,
      responseStatus: attendee.state || 'needsAction',
    }))
    .sort((left, right) => (left.email < right.email ? -1 : left.email > right.email ? 1 : 0));

  const values: GoogleEventPayload = {
    id: event.googleId,
    start,
    end,
    summary: event.name,
    description: event.description,
    location: event.location ?? '',
    guestsCanModify: !event.guestsReadonly,
    organizer: {
      email: event.userEmail,
      self: event.userId === input.currentUserId,
    },
    attendees,
    extendedProperties: {
      shared: { [`${input.dbname}_odoo_id`]: event.id },
    },
    reminders: { overrides: reminders, useDefault: false },
  };

  if (
    !event.googleId &&
    !event.videocallLocation &&
    !event.location &&
    !input.disableAutoVideocallLink
  ) {
    values.conferenceData = { createRequest: { requestId: input.conferenceRequestId } };
  }
  if (event.googleId && !event.videocallLocation) {
    values.conferenceData = null;
  }
  if (event.privacy) {
    values.visibility = event.privacy === 'members_only' ? 'private' : event.privacy;
  }
  if (event.showAs) {
    values.transparency = event.showAs === 'busy' ? 'opaque' : 'transparent';
  }
  if (!event.active) {
    values.status = 'cancelled';
  }

  if (event.userId != null && event.userId !== input.currentUserId && !input.ownerHasGoogleToken) {
    values.extendedProperties.shared![`${input.dbname}_owner_id`] = event.userId;
  } else if (event.userId == null) {
    // Only the organizer can write shared properties: keep the minimal keys
    // and store the link privately instead (Google sharing rules).
    const keepKeys = new Set(['id', 'summary', 'attendees', 'start', 'end', 'reminders']);
    for (const key of Object.keys(values)) {
      if (!keepKeys.has(key)) {
        delete (values as unknown as Record<string, unknown>)[key];
      }
    }
    values.extendedProperties = {
      private: { [`${input.dbname}_odoo_id`]: event.id },
    };
  }
  return values;
}
