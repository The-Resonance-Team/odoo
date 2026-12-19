// Pure ports of the Google calendar list synchronization and calendar.user
// extensions. Sources (pinned 67611077d3ee):
//   odoo-old/addons/google_calendar/models/calendar_calendar.py
//   odoo-old/addons/google_calendar/models/calendar_user.py
// Searches, creates, writes and API calls stay in the caller;
// docs/diff/google-calendar.md maps every method.

/**
 * `GOOGLE_TO_ODOO_ACCESS_ROLE` (calendar_calendar.py:16-23): Google's ACL role
 * to Odoo's. Google's `owner` is a sharing role, not the data owner, so it maps
 * to writer here; `_get_odoo_access_role` promotes the real cases.
 */
export const GOOGLE_TO_ODOO_ACCESS_ROLE: Readonly<Record<string, string>> = {
  freeBusyReader: 'freeBusyReader',
  reader: 'reader',
  writer: 'writer',
  writerWithoutPrivateAccess: 'writer',
  owner: 'writer',
};

export interface GoogleCalendarInput {
  readonly id: string;
  readonly summary: string | null;
  readonly summaryOverride: string | null;
  readonly accessRole: string | null;
  readonly primary: boolean;
  readonly dataOwner: string | null;
  readonly deleted: boolean;
  /** The matching Odoo calendar id, when it exists in the database. */
  readonly odooId: number | null;
}

export interface OdooCalendarUserInput {
  readonly id: number;
  readonly userId: number;
  readonly accessRole: string;
  readonly name: string | null;
}

export interface OdooCalendarInput {
  readonly id: number;
  readonly isImportPending: boolean;
  /** All memberships of the calendar. */
  readonly calendarUsers: readonly OdooCalendarUserInput[];
}

export interface AccessRoleInput {
  readonly primary: boolean;
  readonly accessRole: string | null;
  readonly dataOwner: string | null;
  readonly userGoogleEmail: string | null;
}

/**
 * `_get_odoo_access_role` (calendar_calendar.py:172-190): the primary calendar
 * is owned; otherwise the user owns a secondary calendar only when Google's
 * data owner is their account email. Unknown roles are null (Odoo False).
 */
export function getOdooAccessRole(input: AccessRoleInput): string | null {
  if (
    input.primary ||
    (input.accessRole === 'owner' &&
      Boolean(input.dataOwner) &&
      input.dataOwner === input.userGoogleEmail)
  ) {
    return 'owner';
  }
  return GOOGLE_TO_ODOO_ACCESS_ROLE[input.accessRole ?? ''] ?? null;
}

export type CalendarUserCommand =
  | {
      readonly op: 'update';
      readonly id: number;
      readonly values: { readonly accessRole: string; readonly name: string | null };
    }
  | {
      readonly op: 'create';
      readonly values: {
        readonly userId: number;
        readonly accessRole: string;
        readonly googleSyncEnabled: false;
        readonly isFilterActive: false;
        readonly isFilterChecked: false;
        readonly name: string | null;
      };
    };

export interface CalendarOdooValuesInput {
  readonly googleCalendar: GoogleCalendarInput;
  readonly odooCalendar: OdooCalendarInput | null;
  readonly currentUserId: number;
  readonly userGoogleEmail: string | null;
  /** The current user's membership on the Odoo calendar, if any. */
  readonly existingCalendarUser: OdooCalendarUserInput | null;
}

export interface CalendarOdooValues {
  readonly name: string | null;
  readonly calendarUserCommand: CalendarUserCommand;
  readonly googleId: string;
  readonly calendarDefaultPrivacy: 'members_only';
  readonly isImportPending: boolean;
}

/**
 * `_odoo_values` (calendar_calendar.py:139-170): values written when a Google
 * calendar is imported. A second owner (multiple Odoo users on one Google
 * account) is demoted to writer. An existing membership is updated, otherwise
 * one is created without sync enabled, hidden from filters and, when the user
 * imports it explicitly, with the Google label. The calendar stays pending
 * import until the user enables sync.
 */
export function computeCalendarOdooValues(input: CalendarOdooValuesInput): CalendarOdooValues {
  const google = input.googleCalendar;
  let newAccessRole = getOdooAccessRole({
    primary: google.primary,
    accessRole: google.accessRole,
    dataOwner: google.dataOwner,
    userGoogleEmail: input.userGoogleEmail,
  });
  if (
    newAccessRole === 'owner' &&
    input.odooCalendar?.calendarUsers.some(
      (membership) =>
        membership.accessRole === 'owner' && membership.userId !== input.currentUserId,
    )
  ) {
    newAccessRole = 'writer';
  }
  let command: CalendarUserCommand;
  if (input.existingCalendarUser) {
    command = {
      op: 'update',
      id: input.existingCalendarUser.id,
      values: {
        accessRole: newAccessRole || input.existingCalendarUser.accessRole,
        name: google.summaryOverride || google.summary || input.existingCalendarUser.name,
      },
    };
  } else {
    command = {
      op: 'create',
      values: {
        userId: input.currentUserId,
        accessRole: newAccessRole || 'freeBusyReader',
        googleSyncEnabled: false,
        isFilterActive: false,
        isFilterChecked: false,
        name: google.summaryOverride || google.summary,
      },
    };
  }
  return {
    name: google.summary,
    calendarUserCommand: command,
    googleId: google.id,
    calendarDefaultPrivacy: 'members_only',
    isImportPending: !input.odooCalendar || input.odooCalendar.isImportPending,
  };
}

export interface CalendarClassification {
  readonly primaryIds: readonly string[];
  readonly newIds: readonly string[];
  readonly updatedIds: readonly string[];
  readonly deletedOdooIds: readonly number[];
}

/**
 * The sets of `_sync_calendars_google2odoo` (calendar_calendar.py:87-105):
 * existing calendars are updated unless deleted, the primary is handled
 * separately and never created, deleted calendars are unlinked by the caller.
 */
export function classifyCalendarsGoogle2Odoo(
  calendars: readonly GoogleCalendarInput[],
): CalendarClassification {
  const primary = calendars.filter((calendar) => calendar.primary);
  const existing = calendars.filter((calendar) => calendar.odooId !== null);
  const deleted = calendars.filter((calendar) => calendar.deleted);
  const updated = existing.filter((calendar) => !calendar.deleted);
  const updatedIds = new Set(updated.map((calendar) => calendar.id));
  const primaryIds = new Set(primary.map((calendar) => calendar.id));
  const deletedIds = new Set(deleted.map((calendar) => calendar.id));
  const newIds = calendars.filter(
    (calendar) =>
      !updatedIds.has(calendar.id) && !primaryIds.has(calendar.id) && !deletedIds.has(calendar.id),
  );
  return {
    primaryIds: primary.map((calendar) => calendar.id),
    newIds: newIds.map((calendar) => calendar.id),
    updatedIds: updated.map((calendar) => calendar.id),
    deletedOdooIds: deleted.flatMap((calendar) =>
      calendar.odooId === null ? [] : [calendar.odooId],
    ),
  };
}

/**
 * Python's `urllib.parse.quote(value, safe='')`: encodeURIComponent also
 * leaves `!'()*` unescaped, so they are encoded explicitly.
 */
export function quoteGoogleCalendarId(googleId: string): string {
  return encodeURIComponent(googleId).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * `get_google_path` (calendar_calendar.py:244-250): 'primary' for the primary
 * calendar, the quoted Google id otherwise, null when the calendar has no
 * Google id and must not be synchronized.
 */
export function getGooglePath(input: {
  readonly isPrimary: boolean;
  readonly googleId: string | null;
}): string | null {
  if (input.isPrimary) {
    return 'primary';
  }
  return input.googleId ? quoteGoogleCalendarId(input.googleId) : null;
}

export type CalendarSyncAction = 'insert' | 'patch' | 'none';

/**
 * `_sync_calendars_odoo2google` (calendar_calendar.py:125-137): a new
 * non-primary calendar is inserted only by its owner; everything else that is
 * not new is patched. Calendars are never deleted on Google.
 */
export function computeCalendarSyncAction(input: {
  readonly googleId: string | null;
  readonly isPrimary: boolean;
  readonly ownerId: number | null;
  readonly currentUserId: number;
}): CalendarSyncAction {
  if (!input.googleId && !input.isPrimary) {
    return input.currentUserId === input.ownerId ? 'insert' : 'none';
  }
  return 'patch';
}

/** `GoogleCalendar.get_primary` (google_calendar.py:27-28): the primary entries. */
export function getPrimaryCalendars<T extends { readonly primary: boolean }>(
  calendars: readonly T[],
): T[] {
  return calendars.filter((calendar) => calendar.primary);
}

/** `GoogleCalendar.get_deleted` (google_calendar.py:24-25): the deleted entries. */
export function getDeletedCalendars<T extends { readonly deleted: boolean }>(
  calendars: readonly T[],
): T[] {
  return calendars.filter((calendar) => calendar.deleted);
}
