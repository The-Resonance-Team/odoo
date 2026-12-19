// Pure ports of the attendee and reminder commands built from a Google event.
// Source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _odoo_attendee_commands :255-294
//   _odoo_reminders_commands :296-346
// (pinned 67611077d3ee). Searches, creates and the ORM command execution
// stay in the caller; docs/diff/google-calendar.md maps the methods.

import { formatPythonNumber } from './datetime';

export interface GoogleAttendeeInput {
  /** The raw Google email. */
  readonly email: string | null;
  /** `tools.email_normalize(email)`, supplied by the caller. */
  readonly emailNormalized: string | null;
  readonly responseStatus: string | null;
  readonly self: boolean;
  readonly displayName: string | null;
}

export interface ExistingAttendeeInput {
  readonly id: number;
  readonly email: string | null;
  readonly emailNormalized: string | null;
  readonly partnerId: number;
}

export interface SyncPartnerInput {
  readonly id: number;
  readonly name: string | null;
  readonly email: string | null;
  readonly emailNormalized: string | null;
}

export type AttendeeCommand =
  | { readonly op: 'update'; readonly attendeeId: number; readonly state: string | null }
  | { readonly op: 'create'; readonly state: string | null; readonly partnerId: number }
  | { readonly op: 'unlink'; readonly attendeeId: number };

export type PartnerCommand =
  | { readonly op: 'link'; readonly partnerId: number }
  | { readonly op: 'unlink'; readonly partnerId: number };

export interface PartnerNameUpdate {
  readonly partnerId: number;
  readonly name: string;
}

export interface AttendeeCommandsPlan {
  readonly attendeeCommands: readonly AttendeeCommand[];
  readonly partnerCommands: readonly PartnerCommand[];
  /** Partners whose empty name was filled from the Google display name. */
  readonly partnerNameUpdates: readonly PartnerNameUpdate[];
}

export interface AttendeeCommandsInput {
  readonly googleAttendees: readonly GoogleAttendeeInput[];
  readonly existingAttendees: readonly ExistingAttendeeInput[];
  /** Partners resolved from the attendee emails. */
  readonly partners: readonly SyncPartnerInput[];
  readonly currentUserPartnerId: number;
  /** The current user's raw email, compared like Odoo does. */
  readonly currentUserEmail: string | null;
}

/**
 * `_odoo_attendee_commands` (calendar_event.py:255-294): update attendees
 * matched by normalized email, create attendees for known partners (the
 * current user's partner for the `self` attendee), and remove old attendees
 * that are no longer in the Google list and are not the current user.
 *
 * Odoo quirks are preserved: the existence test compares the raw Google email
 * with a map keyed by normalized email, and the removal test compares a
 * normalized email with the raw user email.
 */
export function planAttendeeCommands(input: AttendeeCommandsInput): AttendeeCommandsPlan {
  const attendeeCommands: AttendeeCommand[] = [];
  const partnerCommands: PartnerCommand[] = [];
  const partnerNameUpdates: PartnerNameUpdate[] = [];
  const emails = input.googleAttendees.map((attendee) => attendee.email);

  const attendeesByEmails = new Map<string | null, ExistingAttendeeInput>();
  for (const attendee of input.existingAttendees) {
    attendeesByEmails.set(attendee.emailNormalized, attendee);
  }
  const partnersByEmail = new Map<string, SyncPartnerInput>();
  for (const partner of input.partners) {
    const key = partner.emailNormalized || partner.email;
    if (key) {
      partnersByEmail.set(key, partner);
    }
  }

  for (const googleAttendee of input.googleAttendees) {
    const attendeeEmail = googleAttendee.email;
    const attendeeEmailNormalized = googleAttendee.emailNormalized;
    // Odoo compares a raw email with normalized map keys; a missing email never matches.
    const existing = attendeeEmail ? attendeesByEmails.get(attendeeEmail) : undefined;
    if (existing) {
      attendeeCommands.push({
        op: 'update',
        attendeeId: existing.id,
        state: googleAttendee.responseStatus,
      });
      continue;
    }
    let partner: SyncPartnerInput | { id: number; name: string | null } | null = null;
    if (googleAttendee.self) {
      partner = { id: input.currentUserPartnerId, name: null };
    } else if (attendeeEmailNormalized && partnersByEmail.has(attendeeEmailNormalized)) {
      partner = partnersByEmail.get(attendeeEmailNormalized)!;
    } else if (attendeeEmail && partnersByEmail.has(attendeeEmail)) {
      partner = partnersByEmail.get(attendeeEmail)!;
    } else {
      continue;
    }
    attendeeCommands.push({
      op: 'create',
      state: googleAttendee.responseStatus,
      partnerId: partner.id,
    });
    partnerCommands.push({ op: 'link', partnerId: partner.id });
    if (googleAttendee.displayName && !partner.name) {
      partnerNameUpdates.push({ partnerId: partner.id, name: googleAttendee.displayName });
    }
  }

  for (const odooAttendee of attendeesByEmails.values()) {
    const email = odooAttendee.emailNormalized;
    if (!emails.includes(email) && email !== input.currentUserEmail) {
      attendeeCommands.push({ op: 'unlink', attendeeId: odooAttendee.id });
      partnerCommands.push({ op: 'unlink', partnerId: odooAttendee.partnerId });
    }
  }
  return { attendeeCommands, partnerCommands, partnerNameUpdates };
}

export interface GoogleReminderInput {
  readonly method: string | null;
  readonly minutes: number | null;
}

/**
 * The reminder selection of `_odoo_values` (calendar_event.py:190-200):
 * explicit overrides win, else Google's default reminders when `useDefault`
 * is set, else none. An empty overrides list counts as absent.
 */
export function selectReminderOverrides(
  reminders: unknown,
  defaultReminders: readonly GoogleReminderInput[],
): GoogleReminderInput[] {
  const record =
    reminders && typeof reminders === 'object' && !Array.isArray(reminders)
      ? (reminders as Record<string, unknown>)
      : {};
  const overrides = record.overrides;
  if (Array.isArray(overrides) && overrides.length > 0) {
    return overrides as GoogleReminderInput[];
  }
  return record.useDefault ? [...defaultReminders] : [];
}

export interface ExistingAlarmInput {
  readonly id: number;
  readonly alarmType: string;
  readonly durationMinutes: number;
}

export type AlarmInterval = 'days' | 'hours' | 'minutes';

export interface AlarmCreateValues {
  readonly duration: number;
  readonly interval: AlarmInterval;
  readonly name: string;
  readonly alarmType: 'email' | 'notification';
}

export interface ReminderPlan {
  /** The alarm already matching type and delay, or null when one is created. */
  readonly existingAlarmId: number | null;
  readonly createValues: AlarmCreateValues | null;
}

export interface ReminderLabels {
  readonly email?: string;
  readonly notification?: string;
}

/**
 * `_odoo_reminders_commands` (calendar_event.py:296-346): link an existing
 * alarm with the same type and delay, else plan its creation. The name picks
 * the largest unit dividing the delay (days, hours, minutes) and keeps
 * Python's float formatting for the divided durations.
 */
export function planReminderCommands(
  reminders: readonly GoogleReminderInput[],
  existingAlarms: readonly ExistingAlarmInput[],
  labels: ReminderLabels = {},
): ReminderPlan[] {
  const plans: ReminderPlan[] = [];
  for (const reminder of reminders) {
    const alarmType = reminder.method === 'email' ? 'email' : 'notification';
    const alarmTypeLabel =
      alarmType === 'email' ? (labels.email ?? 'Email') : (labels.notification ?? 'Notification');
    const minutes = reminder.minutes ?? 0;
    const alarm = existingAlarms.find(
      (candidate) => candidate.alarmType === alarmType && candidate.durationMinutes === minutes,
    );
    if (alarm) {
      plans.push({ existingAlarmId: alarm.id, createValues: null });
      continue;
    }
    let interval: AlarmInterval;
    let duration: number;
    let name: string;
    if (minutes % (60 * 24) === 0) {
      interval = 'days';
      duration = minutes / 60 / 24;
      name = `${alarmTypeLabel} - ${formatPythonNumber(duration, true)} Days`;
    } else if (minutes % 60 === 0) {
      interval = 'hours';
      duration = minutes / 60;
      name = `${alarmTypeLabel} - ${formatPythonNumber(duration, true)} Hours`;
    } else {
      interval = 'minutes';
      duration = minutes;
      name = `${alarmTypeLabel} - ${formatPythonNumber(duration)} Minutes`;
    }
    plans.push({
      existingAlarmId: null,
      createValues: { duration, interval, name, alarmType },
    });
  }
  return plans;
}
