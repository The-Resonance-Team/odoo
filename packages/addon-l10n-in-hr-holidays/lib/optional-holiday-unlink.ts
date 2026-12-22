// Pure port of the optional holiday unlink guard.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/l10n_in_hr_leave_optional_holiday.py:32-50
//   _unlink_except_optional_holidays
// (pinned 67611077d3ee). The search_count itself is ORM work: the domain is
// built here and the linked requests are an input.

import { compareCalendarDates } from '@odoo/addon-resource';

import type { CalendarDate } from './types';

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

interface HolidayDate {
  readonly date: CalendarDate | null;
}

/**
 * `domain & dates_domain` of `_unlink_except_optional_holidays`
 * (l10n_in_hr_leave_optional_holiday.py:34-46) in Odoo's prefix notation:
 * the leave type is limited to optional days AND the request overlaps one of
 * the holidays. With no holiday, Domain.OR is False and the AND keeps the
 * first condition alone (:34-35, Odoo Domain normalization).
 */
export function optionalHolidayUnlinkLeaveDomain(holidays: readonly HolidayDate[]): Domain {
  const limited: DomainLeaf = ['work_entry_type_id.l10n_in_is_limited_to_optional_days', '=', true];
  const ranges = holidays.map(
    (holiday) =>
      [
        ['request_date_from', '<=', holiday.date],
        ['request_date_to', '>=', holiday.date],
      ] as const,
  );
  if (ranges.length === 0) {
    // Domain.OR([]) is False, and condition & False is the condition.
    return [limited];
  }
  if (ranges.length === 1) {
    // Domain(condition) & DomainAnd(from, to) flattens to one AND of three.
    return ['&', '&', limited, ...ranges[0]];
  }
  const orPrefix = Array.from({ length: ranges.length - 1 }, (): '|' => '|');
  return ['&', limited, ...orPrefix, ...ranges.flatMap((range) => ['&', ...range] as const)];
}

/** One leave as the unlink domain reads it. */
export interface OptionalHolidayLeave {
  readonly limitedToOptionalDays: boolean;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
}

/**
 * The predicate of the domain above: a leave request of a type limited to
 * optional days whose dates contain one of the holidays. Null dates never
 * match, like an SQL comparison with NULL.
 */
export function isLeaveRequestLinkedToOptionalHolidays(
  leave: OptionalHolidayLeave,
  holidays: readonly HolidayDate[],
): boolean {
  const from = leave.requestDateFrom;
  const to = leave.requestDateTo;
  if (!leave.limitedToOptionalDays || from === null || to === null) {
    return false;
  }
  return holidays.some(
    (holiday) =>
      holiday.date !== null &&
      compareCalendarDates(from, holiday.date) <= 0 &&
      compareCalendarDates(to, holiday.date) >= 0,
  );
}

/** `env["hr.leave"].search_count(domain & dates_domain, limit=1)` as a predicate. */
export function hasLinkedLeaveRequest(
  leaves: readonly OptionalHolidayLeave[],
  holidays: readonly HolidayDate[],
): boolean {
  return leaves.some((leave) => isLeaveRequestLinkedToOptionalHolidays(leave, holidays));
}

/**
 * The guard message (l10n_in_hr_leave_optional_holiday.py:48-49), or null when
 * no leave request is linked.
 */
export function checkOptionalHolidayUnlink(hasLinkedRequest: boolean): string | null {
  if (hasLinkedRequest) {
    return 'You cannot delete an Optional Holiday that is linked to a leave request.';
  }
  return null;
}
