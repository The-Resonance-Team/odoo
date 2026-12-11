import { describe, expect, test } from 'bun:test';

import {
  checkTimesheetCreate,
  checkTimesheetUnlink,
  checkTimesheetWrite,
  computeTimesheetReadonly,
  getTimesheetRedirectAction,
  isReadonlyTimesheet,
  TIMESHEET_LEAVE_UNLINK_ERROR,
  TIMESHEET_LEAVE_WRITE_ERROR,
  TIMESHEET_PUBLIC_HOLIDAY_UNLINK_ERROR,
  TIMESHEET_PUBLIC_HOLIDAY_WRITE_ERROR,
} from '../index';
import type { TimesheetUnlinkCheck } from '../index';

// Odoo 20 source:
// odoo-old/addons/project_timesheet_holidays/models/account_analytic.py:18-56.
// Odoo cases: tests/test_timesheet_holidays.py
// test_timesheet_time_off_including_public_holiday (a time off line cannot be
// written and no line can be created on the time off task) and
// tests/test_timesheet_global_time_off.py test_unlink_timesheet_with_global_time_off
// (a public holiday line cannot be unlinked).

describe('isReadonlyTimesheet (_is_readonly, :18-19)', () => {
  const line = { holidayId: null, globalLeaveId: null, baseReadonly: false };

  test('the base decision is kept', () => {
    expect(isReadonlyTimesheet({ ...line, baseReadonly: true })).toBe(true);
    expect(isReadonlyTimesheet(line)).toBe(false);
  });

  test('a time off or public holiday link makes the line readonly', () => {
    expect(isReadonlyTimesheet({ ...line, holidayId: 1n })).toBe(true);
    expect(isReadonlyTimesheet({ ...line, globalLeaveId: 2n })).toBe(true);
  });
});

describe('computeTimesheetReadonly (hr_timesheet _compute_readonly_timesheet)', () => {
  const lines = [
    { holidayId: 1n, globalLeaveId: null, baseReadonly: false },
    { holidayId: null, globalLeaveId: null, baseReadonly: false },
  ];

  test('an internal user follows each line', () => {
    expect(computeTimesheetReadonly({ isInternalUser: true, lines })).toEqual([true, false]);
  });

  test('a portal user gets no writable line', () => {
    expect(computeTimesheetReadonly({ isInternalUser: false, lines })).toEqual([true, true]);
  });
});

describe('getTimesheetRedirectAction (_get_redirect_action, :21-33)', () => {
  const views = { leaveFormViewId: 11n, leaveTreeViewId: 12n };

  test('several holidays open the list and form on the domain', () => {
    expect(getTimesheetRedirectAction({ ...views, holidayIds: [1n, 2n] })).toEqual({
      name: 'Time Off',
      type: 'ir.actions.act_window',
      resModel: 'hr.leave',
      views: [
        [12n, 'list'],
        [11n, 'form'],
      ],
      domain: [['id', 'in', [1n, 2n]]],
    });
  });

  test('one holiday opens its form directly', () => {
    expect(getTimesheetRedirectAction({ ...views, holidayIds: [1n] })).toMatchObject({
      views: [[11n, 'form']],
      resId: 1n,
    });
  });
});

describe('checkTimesheetUnlink (_unlink_except_linked_leave, :35-44)', () => {
  const base = {
    userHasHolidaysGroup: false,
    userId: 7n,
    holidayUserIds: new Map([[1n, [7n]]]),
    leaveFormViewId: 11n,
    leaveTreeViewId: 12n,
  };

  test('a public holiday line is never deletable', () => {
    expect(
      checkTimesheetUnlink({
        ...base,
        lines: [{ holidayId: null, globalLeaveId: 2n }],
        userHasHolidaysGroup: true,
      }),
    ).toEqual({ kind: 'user-error', message: TIMESHEET_PUBLIC_HOLIDAY_UNLINK_ERROR });
  });

  test('a time off line is an error for a user outside the group and not on the leave', () => {
    expect(
      checkTimesheetUnlink({
        ...base,
        lines: [{ holidayId: 1n, globalLeaveId: null }],
        holidayUserIds: new Map([[1n, [8n]]]),
      }),
    ).toEqual({ kind: 'user-error', message: TIMESHEET_LEAVE_UNLINK_ERROR });
  });

  test('a holidays user or the leave owner gets the redirect warning', () => {
    const expected: TimesheetUnlinkCheck = {
      kind: 'redirect',
      message: TIMESHEET_LEAVE_UNLINK_ERROR,
      action: getTimesheetRedirectAction({
        leaveFormViewId: 11n,
        leaveTreeViewId: 12n,
        holidayIds: [1n],
      }),
    };
    expect(
      checkTimesheetUnlink({
        ...base,
        lines: [{ holidayId: 1n, globalLeaveId: null }],
        userHasHolidaysGroup: true,
      }),
    ).toEqual(expected);
    expect(
      checkTimesheetUnlink({
        ...base,
        lines: [{ holidayId: 1n, globalLeaveId: null }],
      }),
    ).toEqual(expected);
  });

  test('a line without leave link is deletable', () => {
    expect(
      checkTimesheetUnlink({ ...base, lines: [{ holidayId: null, globalLeaveId: null }] }),
    ).toBeNull();
  });
});

describe('checkTimesheetWrite (_check_can_write, :46-51)', () => {
  test('superuser rights bypass the checks', () => {
    expect(checkTimesheetWrite({ su: true, globalLeaveId: 1n, holidayId: 2n })).toBeNull();
  });

  test('a public holiday line and a time off line are protected', () => {
    expect(checkTimesheetWrite({ su: false, globalLeaveId: 1n, holidayId: null })).toBe(
      TIMESHEET_PUBLIC_HOLIDAY_WRITE_ERROR,
    );
    expect(checkTimesheetWrite({ su: false, globalLeaveId: null, holidayId: 2n })).toBe(
      TIMESHEET_LEAVE_WRITE_ERROR,
    );
    expect(checkTimesheetWrite({ su: false, globalLeaveId: null, holidayId: null })).toBeNull();
  });
});

describe('checkTimesheetCreate (_check_can_create, :53-56)', () => {
  test('no line can be created on a time off task without superuser rights', () => {
    expect(checkTimesheetCreate({ su: false, taskIsTimeoff: true })).toBe(
      TIMESHEET_LEAVE_WRITE_ERROR,
    );
    expect(checkTimesheetCreate({ su: true, taskIsTimeoff: true })).toBeNull();
    expect(checkTimesheetCreate({ su: false, taskIsTimeoff: false })).toBeNull();
  });
});
