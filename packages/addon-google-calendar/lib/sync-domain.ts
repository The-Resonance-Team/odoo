// Pure ports of the Google Calendar synchronization search domains.
// Sources (pinned 67611077d3ee):
//   odoo-old/addons/google_calendar/models/calendar_event.py  _get_sync_domain :156-172
//   odoo-old/addons/google_calendar/models/google_event_sync.py
//     _get_records_to_sync :405-434, _check_any_records_to_sync :436-441
//   odoo-old/addons/google_calendar/models/calendar_recurrence_rule.py  _get_sync_domain :204-210
//   odoo-old/addons/google_calendar/models/calendar_calendar.py  _get_sync_domain :236-238
//   odoo-old/addons/google_calendar/wizard/reset_account.py  reset_account :15-25
// Searches themselves stay in the caller; docs/diff/google-calendar.md maps
// every method.

import type { Domain } from '@odoo/addon-mail';

import { addDays, formatNaiveDateTime } from './datetime';

export interface EventSyncDomainInput {
  readonly userId: number;
  readonly writableCalendarIds: readonly number[];
  readonly now: Date;
  /** `google_calendar.sync.range_days`; null or 0 falls back to 365. */
  readonly dayRange: number | null;
}

/**
 * `_get_sync_domain` (calendar_event.py:156-172): events attended by the user
 * or in one of their writable calendars, organized, overlapping the
 * +/- day range, and excluding followed recurrence instances (already synced
 * with their recurrence). Odoo passes the user id directly to `in`; the port
 * uses the one-element list it means.
 */
export function computeEventSyncDomain(input: EventSyncDomainInput): Domain {
  const dayRange = input.dayRange || 365;
  const lowerBound = addDays(input.now, -dayRange);
  const upperBound = addDays(input.now, dayRange);
  return [
    '|',
    ['partner_ids.user_ids', 'in', [input.userId]],
    ['calendar_id', 'in', [...input.writableCalendarIds]],
    ['user_id', '!=', false],
    ['stop', '>', formatNaiveDateTime(lowerBound)],
    ['start', '<', formatNaiveDateTime(upperBound)],
    '!',
    '&',
    '&',
    ['recurrency', '=', true],
    ['recurrence_id', '!=', false],
    ['follow_recurrence', '=', true],
  ];
}

export interface RecordsToSyncCalendar {
  readonly id: number;
  readonly isPrimary: boolean;
  readonly accessRole: string | null;
}

export interface RecordsToSyncInput {
  readonly syncDomain: Domain;
  readonly calendar: RecordsToSyncCalendar | null;
  /** Calendars of the user's memberships that are not a primary owner calendar. */
  readonly excludedCalendarIds: readonly number[];
  readonly fullSync?: boolean;
  /** The model's active field, 'active' for events and recurrences. */
  readonly activeName?: string | null;
}

/**
 * `_get_records_to_sync` (google_event_sync.py:405-434): only a calendar where
 * the user is owner or writer syncs; the primary calendar syncs events not in a
 * secondary calendar, another calendar only its own events. Without a full
 * sync, only unlinked active records or records needing sync are returned.
 * Null means the recordset is empty (Odoo returns `self.browse()` without
 * searching).
 */
export function computeRecordsToSyncDomain(input: RecordsToSyncInput): Domain | null {
  if (
    input.calendar &&
    input.calendar.accessRole !== 'owner' &&
    input.calendar.accessRole !== 'writer'
  ) {
    return null;
  }
  let domain: Domain = [...input.syncDomain];
  if (input.calendar?.isPrimary) {
    domain = [
      ...domain,
      ['calendar_id', '!=', false],
      ['calendar_id', 'not in', [...input.excludedCalendarIds]],
    ];
  } else if (input.calendar) {
    domain = [...domain, ['calendar_id', '=', input.calendar.id]];
  }
  if (!input.fullSync) {
    const activeClause: Domain | null = input.activeName
      ? [
          ['google_id', '=', false],
          [input.activeName, '=', true],
        ]
      : null;
    if (activeClause) {
      domain = [...domain, '|', '&', ...activeClause, ['need_sync', '=', true]];
    } else {
      domain = [...domain, '|', ['google_id', '=', false], ['need_sync', '=', true]];
    }
  }
  return domain;
}

/**
 * `_check_any_records_to_sync` (google_event_sync.py:436-441): the same
 * pending clause as `_get_records_to_sync`, used to decide whether the
 * Odoo-to-Google pass runs.
 */
export function computeAnyRecordsToSyncDomain(input: {
  readonly syncDomain: Domain;
  readonly activeName?: string | null;
}): Domain {
  if (input.activeName) {
    return [
      ...input.syncDomain,
      '|',
      '&',
      ['google_id', '=', false],
      [input.activeName, '=', true],
      ['need_sync', '=', true],
    ];
  }
  return [...input.syncDomain, '|', ['google_id', '=', false], ['need_sync', '=', true]];
}

/**
 * `_get_sync_domain` (calendar_recurrence_rule.py:204-210): the user's
 * recurrences with a rule. Historical records may have an empty rule.
 */
export function computeRecurrenceSyncDomain(userId: number): Domain {
  return [
    ['calendar_event_ids.user_id', '=', userId],
    ['rrule', '!=', false],
  ];
}

/**
 * `_get_sync_domain` (calendar_calendar.py:236-238): calendars where the user
 * is owner or writer.
 */
export function computeCalendarSyncDomain(userId: number): Domain {
  return [
    [
      'calendar_user_ids',
      'any',
      [
        ['user_id', '=', userId],
        ['access_role', 'in', ['owner', 'writer']],
      ],
    ],
  ];
}

export interface ResetAccountEventDomainInput {
  readonly ownedCalendarIds: readonly number[];
  readonly userId: number;
}

/**
 * The event search of `reset_account` (reset_account.py:15-21): every Google
 * linked event in a calendar the user owns or organized by them.
 */
export function computeResetAccountEventDomain(input: ResetAccountEventDomainInput): Domain {
  return [
    ['google_id', '!=', false],
    '|',
    ['calendar_id', 'in', [...input.ownedCalendarIds]],
    ['user_id', '=', input.userId],
  ];
}

/** The recurrence search of `reset_account` (reset_account.py:22-25). */
export function computeResetAccountRecurrenceDomain(eventIds: readonly number[]): Domain {
  return [
    ['base_event_id', 'in', [...eventIds]],
    ['google_id', '!=', false],
  ];
}

/**
 * `_from_google_ids` (google_sync.py:39-43): the search domain for Google ids;
 * an empty list browses nothing instead of searching.
 */
export function computeFromGoogleIdsDomain(googleIds: readonly string[]): Domain | null {
  if (googleIds.length === 0) {
    return null;
  }
  return [['google_id', 'in', [...googleIds]]];
}

export interface FullSyncTimeRange {
  /** RFC3339 UTC lower bound, `timeMin`. */
  readonly timeMin: string;
  /** RFC3339 UTC upper bound, `timeMax`. */
  readonly timeMax: string;
}

/**
 * The full-sync range of `get_events` (google_calendar_service.py:108-115): one
 * year in the past and the future by default, as RFC3339 UTC strings.
 */
export function computeFullSyncTimeRange(now: Date, dayRange: number | null): FullSyncTimeRange {
  const range = dayRange || 365;
  const toParam = (value: Date): string => `${formatNaiveDateTime(value).replace(' ', 'T')}Z`;
  return { timeMin: toParam(addDays(now, -range)), timeMax: toParam(addDays(now, range)) };
}
