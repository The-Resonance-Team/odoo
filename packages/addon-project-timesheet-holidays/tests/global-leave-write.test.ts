import { describe, expect, test } from 'bun:test';

import { getOverlappingHrLeavesDomain, selectGlobalLeavesToRegenerate } from '../index';

// Odoo 20 source:
// odoo-old/addons/project_timesheet_holidays/models/resource_calendar_leaves.py:248-286.
// Odoo cases: tests/test_timesheet_global_time_off.py
// test_timesheet_creation_and_deletion_for_calendar_update and
// test_global_time_off_timesheet_creation_after_leave_refusal exercise the
// regeneration this plan feeds.

const d = (value: string): Date => new Date(value);

describe('getOverlappingHrLeavesDomain (_get_overlapping_hr_leaves, :248-260)', () => {
  const globalLeave = {
    id: 100n,
    companyId: 1n,
    dateFrom: d('2021-01-04T07:00:00Z'),
    dateTo: d('2021-01-08T18:00:00Z'),
    calendarId: null as bigint | null,
  };

  test('the base domain is the company, the overlap and the validated state', () => {
    expect(getOverlappingHrLeavesDomain(globalLeave)).toEqual([
      ['company_id', '=', 1n],
      ['date_from', '<=', globalLeave.dateTo],
      ['date_to', '>=', globalLeave.dateFrom],
      ['state', '=', 'validate'],
    ]);
  });

  test('a calendar holiday also restricts the leave calendar', () => {
    expect(getOverlappingHrLeavesDomain({ ...globalLeave, calendarId: 10n })).toEqual([
      ['company_id', '=', 1n],
      ['date_from', '<=', globalLeave.dateTo],
      ['date_to', '>=', globalLeave.dateFrom],
      ['state', '=', 'validate'],
      ['resource_calendar_id', 'in', [false, 10n]],
    ]);
  });

  test('the caller extra domain comes first', () => {
    expect(
      getOverlappingHrLeavesDomain(globalLeave, [['resource_calendar_id', '!=', 10n]])[0],
    ).toEqual(['resource_calendar_id', '!=', 10n]);
  });
});

describe('selectGlobalLeavesToRegenerate (write, :269-273)', () => {
  const leaves = [
    {
      id: 1n,
      dateFrom: d('2021-01-04T07:00:00Z'),
      dateTo: d('2021-01-04T18:00:00Z'),
      calendarId: 10n,
    },
    {
      id: 2n,
      dateFrom: d('2021-01-05T07:00:00Z'),
      dateTo: d('2021-01-05T18:00:00Z'),
      calendarId: 20n,
    },
  ];

  test('a date write without calendar selects every leave', () => {
    // Odoo's third clause is `calendar_id is None or ...`: without a
    // calendar_id value every leave matches, even with unchanged dates.
    expect(selectGlobalLeavesToRegenerate(leaves, { dateFrom: leaves[0].dateFrom })).toEqual([
      1n,
      2n,
    ]);
  });

  test('a changed date selects the leaves whose value differs', () => {
    expect(
      selectGlobalLeavesToRegenerate([leaves[0]], {
        dateFrom: d('2021-01-04T08:00:00Z'),
        calendarId: leaves[0].calendarId,
      }),
    ).toEqual([1n]);
    expect(
      selectGlobalLeavesToRegenerate([leaves[0]], {
        dateFrom: leaves[0].dateFrom,
        calendarId: leaves[0].calendarId,
      }),
    ).toEqual([]);
  });

  test('no relevant value selects nothing', () => {
    expect(selectGlobalLeavesToRegenerate(leaves, {})).toEqual([]);
  });

  test('a calendar change selects the leaves with another calendar', () => {
    expect(
      selectGlobalLeavesToRegenerate(leaves, { hasCalendarId: true, calendarId: 20n }),
    ).toEqual([1n]);
  });

  test('a calendar key without value selects the leaves that have a calendar', () => {
    expect(
      selectGlobalLeavesToRegenerate(leaves, { hasCalendarId: true, calendarId: null }),
    ).toEqual([1n, 2n]);
  });

  test('a calendar key without value does not select a leave without a calendar', () => {
    // Odoo compares `r.calendar_id.id`, False for an empty recordset, with
    // `calendar_id` from vals. False is not None, and a leave without a
    // calendar compares False != False, so it is not selected.
    const withNoCalendar = [
      ...leaves,
      {
        id: 3n,
        dateFrom: d('2021-01-06T07:00:00Z'),
        dateTo: d('2021-01-06T18:00:00Z'),
        calendarId: null as bigint | null,
      },
    ];
    expect(
      selectGlobalLeavesToRegenerate(withNoCalendar, { hasCalendarId: true, calendarId: null }),
    ).toEqual([1n, 2n]);
    // A set calendar still differs from the empty recordset id (False != 10).
    expect(
      selectGlobalLeavesToRegenerate(withNoCalendar, { hasCalendarId: true, calendarId: 10n }),
    ).toEqual([2n, 3n]);
  });
});
