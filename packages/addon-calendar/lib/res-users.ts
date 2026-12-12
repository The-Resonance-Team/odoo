// Pure ports of Odoo 20 res.users calendar extensions.
// Source: odoo-old/addons/calendar/models/res_users.py (pinned 67611077d3ee).
// Recordsets, searches, creates/unlinks and bus sending stay in the caller;
// docs/diff/calendar.md maps every method.

import type { CalendarDate, Domain } from '@odoo/addon-mail';

import { formatNaiveDatetime, formatUtcDate, wallParts, wallToInstant } from './datetime';

export type AccessRole = 'owner' | 'writer' | 'reader';

/** One `calendar.user` membership row. */
export interface CalendarMembership {
  readonly userId: number;
  readonly calendarId: number;
  readonly isPrimary: boolean;
  readonly accessRole: string;
  readonly isFilterActive?: boolean;
  readonly isFilterChecked?: boolean;
  readonly name?: string | null;
}

/**
 * `_compute_primary_calendar` (res_users.py:20-24): the calendar of the primary
 * owner membership, or null. Odoo assigns a filtered recordset to a
 * Many2one; the first matching calendar is kept here.
 */
export function computePrimaryCalendar(memberships: readonly CalendarMembership[]): number | null {
  const primary = memberships.find(
    (membership) => membership.isPrimary && membership.accessRole === 'owner',
  );
  return primary?.calendarId ?? null;
}

export interface CalendarIdSets {
  readonly calendarIds: readonly number[];
  readonly ownedCalendarIds: readonly number[];
  readonly writableCalendarIds: readonly number[];
}

/**
 * `_compute_calendar_ids` (res_users.py:26-34): every calendar the user is a
 * member of, the ones they own and the ones they may write (owner or writer).
 */
export function computeCalendarIds(
  memberships: readonly CalendarMembership[],
  userIds: readonly number[],
): Map<number, CalendarIdSets> {
  const result = new Map<number, CalendarIdSets>();
  for (const userId of userIds) {
    const rows = memberships.filter((membership) => membership.userId === userId);
    result.set(userId, {
      calendarIds: rows.map((row) => row.calendarId),
      ownedCalendarIds: rows
        .filter((row) => row.accessRole === 'owner')
        .map((row) => row.calendarId),
      writableCalendarIds: rows
        .filter((row) => row.accessRole === 'owner' || row.accessRole === 'writer')
        .map((row) => row.calendarId),
    });
  }
  return result;
}

export interface PrimaryCalendarUser {
  readonly id: number;
  readonly displayName: string;
}

export interface PrimaryCalendarMembershipValues {
  readonly userId: number;
  readonly isPrimary: true;
  readonly accessRole: 'owner';
  readonly isFilterActive: true;
  readonly isFilterChecked: true;
  readonly name: string;
}

export interface PrimaryCalendarCreateValues {
  readonly name: string;
  readonly calendarDefaultPrivacy: string;
  readonly calendarUserIds: readonly PrimaryCalendarMembershipValues[];
}

/**
 * `_generate_primary_calendar` (res_users.py:45-60): one calendar per user,
 * named after them, with their primary owner membership. `defaultPrivacy` is
 * `calendar.default_privacy` (Odoo's default is 'public').
 */
export function computePrimaryCalendarCreateValues(
  users: readonly PrimaryCalendarUser[],
  defaultPrivacy: string | null,
): PrimaryCalendarCreateValues[] {
  // get_str(..., 'public'): the default only applies when the key is unset.
  const privacy = defaultPrivacy ?? 'public';
  return users.map((user) => ({
    name: user.displayName,
    calendarDefaultPrivacy: privacy,
    calendarUserIds: [
      {
        userId: user.id,
        isPrimary: true,
        accessRole: 'owner',
        isFilterActive: true,
        isFilterChecked: true,
        name: user.displayName,
      },
    ],
  }));
}

export interface SelectedCalendarsPartnerIdsInput {
  /** `calendar.filters` partner ids for the user. */
  readonly filterPartnerIds: readonly number[];
  readonly userPartnerId: number | null;
  /** Odoo's default is true. */
  readonly includeUser?: boolean;
}

/**
 * `get_selected_calendars_partner_ids` (res_users.py:62-79): the partners checked
 * in the calendar view, plus the current user's partner when asked.
 */
export function computeSelectedCalendarPartnerIds(
  input: SelectedCalendarsPartnerIdsInput,
): number[] {
  const partnerIds = [...input.filterPartnerIds];
  if ((input.includeUser ?? true) && input.userPartnerId != null) {
    partnerIds.push(input.userPartnerId);
  }
  return partnerIds;
}

export interface SystrayDateBounds {
  /** The user's current calendar day. */
  readonly startDate: CalendarDate;
  /** Now, the lower bound for an ongoing or future event. */
  readonly startUtc: Date;
  /** End of the user's day, the upper bound for an event start. */
  readonly stopUtc: Date;
}

/**
 * The date bounds of `_systray_get_calendar_event_domain`
 * (res_users.py:92-153): now, the user's current date and the end of that day
 * converted back to UTC. Without a timezone the day is the UTC day.
 */
export function computeSystrayDateBounds(now: Date, timeZone: string | null): SystrayDateBounds {
  if (!timeZone) {
    return {
      startDate: formatUtcDate(now),
      startUtc: now,
      stopUtc: new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
      ),
    };
  }
  const [year, month, day] = wallParts(now, timeZone);
  const startDate = `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const wallStop = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));
  return { startDate, startUtc: now, stopUtc: wallToInstant(wallStop, timeZone) };
}

export interface SystrayCalendarEventDomainInput {
  readonly bounds: SystrayDateBounds;
  /** `calendar.attendee` ids of the user's non-declined attendees. */
  readonly attendeeIds: readonly number[];
}

/**
 * `_systray_get_calendar_event_domain` (res_users.py:92-153): events with a
 * reminder, attended by the user (not declined), that are all-day today, or
 * that are ongoing or start later today. Odoo's domain is returned in prefix
 * (Polish) notation.
 */
export function computeSystrayCalendarEventDomain(input: SystrayCalendarEventDomainInput): Domain {
  const { bounds } = input;
  const start = formatNaiveDatetime(bounds.startUtc);
  const stop = formatNaiveDatetime(bounds.stopUtc);
  const isTodayAllday: Domain = ['&', ['allday', '=', true], ['start_date', '=', bounds.startDate]];
  const isTodayOngoingOrFuture: Domain = [
    '&',
    '|',
    ['start', '>=', start],
    ['stop', '>=', start],
    ['start', '<=', stop],
  ];
  return [
    '&',
    '&',
    ['alarm_ids', '!=', null],
    ['attendee_ids', 'in', input.attendeeIds],
    '|',
    ...isTodayAllday,
    ...isTodayOngoingOrFuture,
  ];
}
