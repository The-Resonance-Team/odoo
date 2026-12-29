// Pure ports of Microsoft Calendar value mapping.
// Source: odoo-old/addons/microsoft_calendar/models/calendar_event.py and
// models/calendar_recurrence_rule.py (pinned 67611077d3ee). ORM lookups,
// partner resolution and API calls stay in the caller; docs/diff/microsoft-calendar.md maps every method.

export const ATTENDEE_CONVERTER_O2M: Readonly<Record<string, string>> = {
  needsAction: 'notresponded',
  tentative: 'tentativelyaccepted',
  declined: 'declined',
  accepted: 'accepted',
};

export const ATTENDEE_CONVERTER_M2O: Readonly<Record<string, string>> = {
  none: 'needsAction',
  notResponded: 'needsAction',
  tentativelyAccepted: 'tentative',
  declined: 'declined',
  accepted: 'accepted',
  organizer: 'accepted',
};

export const VIDEOCALL_URL_PATTERNS: readonly string[] = ['https://teams.microsoft.com'];

export function isTeamsVideocallLocation(location: string | null | undefined): boolean {
  const value = location ?? '';
  return VIDEOCALL_URL_PATTERNS.some((pattern) => new RegExp(pattern).test(value));
}

const SENSITIVITY_O2M: Readonly<Record<string, string>> = {
  public: 'normal',
  private: 'private',
  members_only: 'private',
  confidential: 'confidential',
};

export const SENSITIVITY_M2O: Readonly<Record<string, string>> = {
  normal: 'public',
  personal: 'private',
  private: 'private',
  confidential: 'confidential',
};

export interface MicrosoftValuesInput {
  readonly name: string | null;
  readonly descriptionHtml: string | null;
  readonly allday: boolean;
  readonly start: Date;
  readonly stop: Date;
  readonly startDateIso: string; // YYYY-MM-DD
  readonly stopDateIso: string; // YYYY-MM-DD (Odoo stop_date)
  readonly location: string | null;
  readonly needVideoCall: boolean;
  readonly videocallLocation: string | null;
  readonly alarmDurationMinutes: number | null;
  readonly userEmail: string | null;
  readonly userDisplayName: string | null;
  readonly isOrganizer: boolean;
  readonly attendees: readonly {
    readonly email: string;
    readonly displayName: string;
    readonly state: string;
    readonly isCurrentUser: boolean;
  }[];
  readonly privacy: string | null | false;
  readonly calendarDefaultPrivacy: string | null | false;
  readonly showAs: string | null;
  readonly active: boolean;
  readonly microsoftRecurrenceMasterId: string | null;
  readonly isSeriesMaster: boolean;
  readonly recurrence?: MicrosoftRecurrencePayload | null;
}

export interface MicrosoftRecurrencePayload {
  readonly pattern: Record<string, unknown>;
  readonly range: Record<string, unknown>;
}

export interface MicrosoftEventPayload {
  [key: string]: unknown;
}

/**
 * _microsoft_values (calendar_event.py:604-760): build the Graph event payload
 * from Odoo field values. Caller supplies normalized/derived inputs (dates as
 * ISO strings, description html, alarm selection, attendee list).
 */
export function computeMicrosoftEventValues(
  fieldsToSync: ReadonlySet<string>,
  input: MicrosoftValuesInput,
  initialValues: Readonly<Record<string, unknown>> = {},
): MicrosoftEventPayload {
  const values: MicrosoftEventPayload = { ...initialValues };
  if (fieldsToSync.size === 0) {
    return values;
  }

  if (input.microsoftRecurrenceMasterId && !values.type) {
    values.seriesMasterId = input.microsoftRecurrenceMasterId;
    values.type = 'exception';
  }

  if (fieldsToSync.has('name')) {
    values.subject = input.name || '';
  }

  if (fieldsToSync.has('description')) {
    values.body = { content: input.descriptionHtml ?? '', contentType: 'html' };
  }

  if (['allday', 'start', 'date_end', 'stop'].some((field) => fieldsToSync.has(field))) {
    if (input.allday) {
      const stopPlusOne = addUtcDaysIso(input.stopDateIso, 1);
      values.start = { dateTime: input.startDateIso, timeZone: 'UTC' };
      values.end = { dateTime: stopPlusOne, timeZone: 'UTC' };
    } else {
      values.start = { dateTime: toUtcIso(input.start), timeZone: 'UTC' };
      values.end = { dateTime: toUtcIso(input.stop), timeZone: 'UTC' };
    }
    values.isAllDay = input.allday;
  }

  if (fieldsToSync.has('location')) {
    values.location = { displayName: input.location || '' };
  }

  if (!input.location && fieldsToSync.has('videocall_location') && input.needVideoCall) {
    values.isOnlineMeeting = true;
    values.onlineMeetingProvider = 'teamsForBusiness';
  } else {
    values.isOnlineMeeting = false;
  }

  if (fieldsToSync.has('alarm_ids')) {
    values.isReminderOn = input.alarmDurationMinutes !== null;
    values.reminderMinutesBeforeStart = input.alarmDurationMinutes ?? 0;
  }

  if (fieldsToSync.has('user_id')) {
    values.organizer = {
      emailAddress: { address: input.userEmail || '', name: input.userDisplayName || '' },
    };
    values.isOrganizer = input.isOrganizer;
  }

  if (fieldsToSync.has('attendee_ids')) {
    values.attendees = input.attendees
      .filter((attendee) => !attendee.isCurrentUser)
      .map((attendee) => ({
        emailAddress: { address: attendee.email || '', name: attendee.displayName || '' },
        status: { response: ATTENDEE_CONVERTER_O2M[attendee.state] ?? 'None' },
      }));
  }

  if (fieldsToSync.has('privacy') || fieldsToSync.has('show_as')) {
    values.showAs = input.showAs ?? null;
    const sensitivity: Record<string, string | undefined> = { ...SENSITIVITY_O2M };
    if (input.calendarDefaultPrivacy) {
      sensitivity['false'] = SENSITIVITY_O2M[String(input.calendarDefaultPrivacy)];
    } else {
      sensitivity['false'] = 'normal';
    }
    const privacyKey = input.privacy === false ? 'false' : String(input.privacy ?? 'false');
    values.sensitivity =
      sensitivity[privacyKey] ??
      (input.privacy ? SENSITIVITY_O2M[String(input.privacy)] : 'normal');
  }

  if (fieldsToSync.has('active') && !input.active) {
    values.isCancelled = true;
  }

  if (values.type === 'seriesMaster' && input.recurrence) {
    values.recurrence = input.recurrence;
  }

  return values;
}

function toUtcIso(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, '+00:00');
}

function addUtcDaysIso(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
