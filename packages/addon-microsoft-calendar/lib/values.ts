// Pure ports of Microsoft Calendar value mapping.
// Source: odoo-old/addons/microsoft_calendar/models/calendar_event.py and
// models/calendar_recurrence_rule.py (pinned 67611077d3ee). ORM lookups,
// partner resolution and API calls stay in the caller; docs/diff/microsoft-calendar.md maps every method.

import type { MicrosoftEventData } from './microsoft-event';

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

const SENSITIVITY_M2O: Readonly<Record<string, string>> = {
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
    values.sensitivity = sensitivity[privacyKey] ?? (input.privacy ? SENSITIVITY_O2M[String(input.privacy)] : 'normal');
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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function parseDateTime(value: unknown): Date | null {
  const s = asString(value);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface MicrosoftToOdooValuesInput {
  readonly event: MicrosoftEventData;
  readonly organizerUserId: number | null;
  readonly defaultCalendarId: number | null;
  readonly existingPartnerCommands: readonly unknown[];
  readonly existingAttendeeCommands: readonly unknown[];
  readonly alarmCommands: readonly unknown[];
  readonly defaultValues?: Readonly<Record<string, unknown>>;
  readonly withIds: boolean;
  readonly create: boolean;
}

export interface OdooEventValues {
  [key: string]: unknown;
}

/**
 * _microsoft_to_odoo_values (calendar_event.py:320-403): map a Graph event to
 * Odoo calendar.event values. Date parsing is simplified (UTC/local naive
 * handling delegated to caller's DB layer in Odoo; here we return JS Dates).
 */
export function computeOdooEventValuesFromMicrosoft(
  input: MicrosoftToOdooValuesInput,
): OdooEventValues {
  const event = input.event;
  const sensitivity = asString(event.sensitivity);
  const startRec = asRecord(event.start);
  const endRec = asRecord(event.end);
  const start = parseDateTime(startRec?.dateTime);
  let stop = parseDateTime(endRec?.dateTime);
  const isAllDay = event.isAllDay === true;
  if (isAllDay && stop) {
    stop = new Date(stop.getTime() - 24 * 60 * 60 * 1000);
  }

  const body = asRecord(event.body);
  const locationRec = asRecord(event.location);

  const values: OdooEventValues = { ...(input.defaultValues ?? {}) };
  values.name = asString(event.subject) || '(No title)';
  values.description = asString(body?.content) || null;
  values.location = asString(locationRec?.displayName) || false;
  values.user_id = input.organizerUserId;
  values.privacy = sensitivity ? (SENSITIVITY_M2O[sensitivity] ?? false) : false;
  values.attendee_ids = input.existingAttendeeCommands;
  values.allday = isAllDay;
  values.start = start;
  values.stop = stop;
  values.show_as = event.showAs === 'free' ? 'free' : 'busy';
  values.recurrency = event.type === 'seriesMaster' || Boolean(asString(event.seriesMasterId));

  if (input.create || input.organizerUserId) {
    values.calendar_id = input.defaultCalendarId;
  }
  if (input.existingPartnerCommands.length > 0) {
    values.partner_ids = input.existingPartnerCommands;
  }

  if (values.recurrency && event.type !== 'seriesMaster') {
    values.follow_recurrence = event.type !== 'exception';
  }

  const onlineMeeting = asRecord(event.onlineMeeting);
  const joinUrl = asString(onlineMeeting?.joinUrl);
  if (event.isOnlineMeeting && joinUrl) {
    values.videocall_location = joinUrl;
  } else {
    const location = typeof values.location === 'string' ? values.location : null;
    if (location && isTeamsVideocallLocation(location)) {
      values.videocall_location = location;
      values.location = false;
    }
  }

  if (input.withIds) {
    values.microsoft_id = asString(event.id);
    values.ms_universal_event_id = asString(event.iCalUId);
  }
  if (values.recurrency) {
    values.microsoft_recurrence_master_id = asString(event.seriesMasterId);
  }
  if (input.alarmCommands.length > 0) {
    values.alarm_ids = input.alarmCommands;
  }
  return values;
}

export type AttendeeCommand =
  | [number, number, Record<string, unknown>]
  | [number, number]
  | [number, number, number];

export interface OdooAttendeeCommandResult {
  readonly attendeeCommands: readonly AttendeeCommand[];
  readonly partnerCommands: readonly AttendeeCommand[];
}

/**
 * _odoo_attendee_commands_m (calendar_event.py:433-488): compute attendee and
 * partner command lists from a Microsoft event. Partner/email resolution is the
 * caller's; this function applies the Odoo decision rules on resolved inputs.
 */
export function computeAttendeeCommandsFromMicrosoft(input: {
  readonly microsoftAttendees: readonly {
    readonly email: string;
    readonly name: string | null;
    readonly response: string | null;
  }[];
  readonly existingAttendees: readonly {
    readonly id: number;
    readonly partnerId: number;
    readonly emailNormalized: string;
  }[];
  readonly partnersByEmail: Readonly<Record<string, { id: number; name: string | null }>>;
  readonly currentUserEmailNormalized: string | null;
  readonly currentUserPartnerId: number;
  readonly currentUserResponse: string | null;
  readonly eventMatchedInOdoo: boolean;
}): OdooAttendeeCommandResult {
  const commandsAttendee: AttendeeCommand[] = [];
  const commandsPartner: AttendeeCommand[] = [];
  const emails = input.microsoftAttendees.map((a) => a.email).filter(Boolean);

  if (!input.eventMatchedInOdoo && input.currentUserEmailNormalized && !emails.includes(input.currentUserEmailNormalized)) {
    commandsAttendee.push([0, 0, { state: 'accepted', partner_id: input.currentUserPartnerId }]);
    commandsPartner.push([4, input.currentUserPartnerId]);
  }

  const attendeesByEmail = new Map(input.existingAttendees.map((a) => [a.emailNormalized, a]));
  for (const att of input.microsoftAttendees) {
    const partner = input.partnersByEmail[att.email] ?? null;
    const responseStatus =
      input.currentUserEmailNormalized === att.email && input.currentUserResponse
        ? input.currentUserResponse
        : (att.response ?? 'none');
    const state = ATTENDEE_CONVERTER_M2O[responseStatus] ?? 'needsAction';
    const existing = attendeesByEmail.get(att.email);
    if (existing) {
      commandsAttendee.push([1, existing.id, { state }]);
    } else if (partner) {
      commandsAttendee.push([0, 0, { state, partner_id: partner.id }]);
      commandsPartner.push([4, partner.id]);
    }
  }

  for (const odooAttendee of input.existingAttendees) {
    if (!emails.includes(odooAttendee.emailNormalized)) {
      commandsAttendee.push([2, odooAttendee.id]);
      commandsPartner.push([3, odooAttendee.partnerId]);
    }
  }

  return { attendeeCommands: commandsAttendee, partnerCommands: commandsPartner };
}

export interface ReminderCommandInput {
  readonly isReminderOn: boolean;
  readonly reminderMinutesBeforeStart: number | null;
  readonly existingAlarmId: number | null;
  readonly existingAlarmMatches: boolean;
  readonly eventNotificationAlarmIds: readonly number[];
}

/**
 * _odoo_reminders_commands_m (calendar_event.py:490-545): map Microsoft
 * reminder to Odoo alarm commands. Alarm lookup/create is the caller's job.
 */
export function computeReminderCommandsFromMicrosoft(
  input: ReminderCommandInput,
): readonly AttendeeCommand[] {
  const commands: AttendeeCommand[] = [];
  if (input.isReminderOn) {
    const minutes = input.reminderMinutesBeforeStart ?? 0;
    if (input.existingAlarmMatches && input.existingAlarmId !== null) {
      commands.push([4, input.existingAlarmId]);
    } else if (input.existingAlarmId === null) {
      const spec = reminderSpec(minutes);
      commands.push([
        0,
        0,
        {
          duration: spec.duration,
          interval: spec.interval,
          name: spec.name,
          alarm_type: 'notification',
        },
      ]);
    }
    for (const alarmId of input.eventNotificationAlarmIds) {
      if (alarmId !== input.existingAlarmId) {
        commands.push([3, alarmId]);
      }
    }
    return commands;
  }

  for (const alarmId of input.eventNotificationAlarmIds) {
    commands.push([3, alarmId]);
  }
  return commands;
}

export function reminderSpec(minutes: number): {
  readonly duration: number;
  readonly interval: 'minutes' | 'hours' | 'days';
  readonly name: string;
} {
  const alarmTypeLabel = 'Notification';
  if (minutes === 0) {
    return { duration: minutes, interval: 'minutes', name: alarmTypeLabel + ' - At time of event' };
  }
  if (minutes % (60 * 24) === 0) {
    const duration = minutes / 60 / 24;
    return { duration, interval: 'days', name: alarmTypeLabel + ' - ' + duration + ' Days' };
  }
  if (minutes % 60 === 0) {
    const duration = minutes / 60;
    return { duration, interval: 'hours', name: alarmTypeLabel + ' - ' + duration + ' Hours' };
  }
  return { duration: minutes, interval: 'minutes', name: alarmTypeLabel + ' - ' + minutes + ' Minutes' };
}
