// Pure ports of the calendar.user Google extensions.
// Source: odoo-old/addons/google_calendar/models/calendar_user.py and
// odoo-old/addons/google_calendar/models/calendar_calendar.py
// (pinned 67611077d3ee). ORM creates/writes stay in the caller;
// docs/diff/google-calendar.md maps every method.

/** `_get_default_calendar_user_values` (calendar_calendar.py:29-32): sync starts with a token. */
export function computeDefaultCalendarUserValues<T extends Record<string, unknown>>(
  base: T,
  hasGoogleToken: boolean,
): T & { google_sync_enabled: boolean } {
  return { ...base, google_sync_enabled: Boolean(hasGoogleToken) };
}

/**
 * `calendar.user.create` (calendar_user.py:20-24): a primary membership enables
 * sync unless the values say otherwise.
 */
export function computeCalendarUserCreateValues<T extends Record<string, unknown>>(
  values: T,
): T & { google_sync_enabled?: boolean } {
  if (values.is_primary && !Object.hasOwn(values, 'google_sync_enabled')) {
    return { ...values, google_sync_enabled: true };
  }
  return values;
}

/**
 * `calendar.user.write` (calendar_user.py:26-33): enabling sync imports the
 * calendar, clearing the pending flag.
 */
export function planCalendarUserWrite(values: Record<string, unknown>): {
  readonly clearImportPending: boolean;
} {
  return { clearImportPending: Boolean(values.google_sync_enabled) };
}

/**
 * `_compute_filters` (calendar_user.py:39-45): enabling sync shows the calendar
 * in the filter list and checks its filter.
 */
export function computeCalendarUserFilters(enabled: boolean): {
  readonly isFilterActive: boolean;
  readonly isFilterChecked: boolean;
} {
  return enabled
    ? { isFilterActive: true, isFilterChecked: true }
    : { isFilterActive: false, isFilterChecked: false };
}

/** `_get_writeable_fields` (calendar_user.py:35-37): users may toggle sync. */
export function getCalendarUserWritableFields(base: ReadonlySet<string>): ReadonlySet<string> {
  return new Set([...base, 'google_sync_enabled']);
}

/**
 * `_get_public_writable_fields` (calendar_calendar.py:252-256): pending
 * calendars can be imported by any member, whatever their access role.
 */
export function getPublicWritableFields(base: ReadonlySet<string>): ReadonlySet<string> {
  return new Set([...base, 'google_sync_enabled', 'is_import_pending']);
}

/** `_get_google_synced_fields_map` (calendar_calendar.py:44-45): Odoo to Google names. */
export const CALENDAR_GOOGLE_SYNCED_FIELDS: ReadonlyMap<string, string> = new Map([
  ['name', 'summary'],
]);

/** `_google_values` (calendar_calendar.py:47-52). */
export function computeCalendarGoogleValues(
  calendar: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [odooField, googleField] of CALENDAR_GOOGLE_SYNCED_FIELDS) {
    values[googleField] = calendar[odooField];
  }
  return values;
}

/** `_google_patch_values` (calendar_calendar.py:54-55). */
export function computeCalendarGooglePatchValues(displayName: string): {
  readonly summaryOverride: string;
} {
  return { summaryOverride: displayName };
}
