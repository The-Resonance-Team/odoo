import { describe, expect, test } from 'bun:test';

import { computeResourceCalendarIds } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py:641-676
// (_compute_resource_calendar_id). The employee calendars (_get_calendars) and
// hr.version rows are inputs.
// Odoo case: addons/hr_holidays/tests/test_multi_contract.py:548
// (a leave keeps the calendar of the version in effect on its dates).

const monday = '2030-09-02';

const leave = (
  id: bigint,
  employeeId: bigint | null = 10n,
  from: string | null = monday,
  to: string | null = monday,
) => ({
  id,
  employeeId,
  requestDateFrom: from,
  requestDateTo: to,
});

const contract = (
  dateStart: string,
  dateEnd: string | null,
  resourceCalendarId: bigint | null,
) => ({
  dateStart,
  dateEnd,
  resourceCalendarId,
});

describe('computeResourceCalendarIds (_compute_resource_calendar_id, :641-676)', () => {
  test('a leave without employee takes the company calendar (:643-647)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n, null)],
      companyCalendarId: 1n,
      employeeCalendars: new Map(),
      contractsByEmployee: new Map(),
    });
    expect(result.get(1n)).toBe(1n);
  });

  test('a leave without request dates takes the company calendar (:643-647)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n, 10n, null, null)],
      companyCalendarId: 1n,
      employeeCalendars: new Map([[monday, new Map([[10n, 30n]])]]),
      contractsByEmployee: new Map(),
    });
    expect(result.get(1n)).toBe(1n);
  });

  test('the employee calendar on the request start is used without contracts (:660-663)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n)],
      companyCalendarId: 1n,
      employeeCalendars: new Map([[monday, new Map([[10n, 30n]])]]),
      contractsByEmployee: new Map(),
    });
    expect(result.get(1n)).toBe(30n);
  });

  test('an overlapping contract overrides the employee calendar (test_multi_contract.py:548)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n)],
      companyCalendarId: 1n,
      employeeCalendars: new Map([[monday, new Map([[10n, 30n]])]]),
      contractsByEmployee: new Map([[10n, [contract('2030-01-01', '2030-12-31', 40n)]]]),
    });
    expect(result.get(1n)).toBe(40n);
  });

  test('a contract outside the request dates is ignored (:669-671)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n)],
      companyCalendarId: 1n,
      employeeCalendars: new Map([[monday, new Map([[10n, 30n]])]]),
      contractsByEmployee: new Map([[10n, [contract('2030-01-01', '2030-01-31', 40n)]]]),
    });
    expect(result.get(1n)).toBe(30n);
  });

  test('an open-ended contract overlaps any later request (:671)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n)],
      companyCalendarId: 1n,
      employeeCalendars: new Map([[monday, new Map([[10n, 30n]])]]),
      contractsByEmployee: new Map([[10n, [contract('2020-01-01', null, 40n)]]]),
    });
    expect(result.get(1n)).toBe(40n);
  });

  test('the first overlapping contract wins (:675)', () => {
    const result = computeResourceCalendarIds({
      leaves: [leave(1n)],
      companyCalendarId: 1n,
      employeeCalendars: new Map(),
      contractsByEmployee: new Map([
        [
          10n,
          [contract('2030-01-01', '2030-12-31', 40n), contract('2030-07-01', '2031-12-31', 35n)],
        ],
      ]),
    });
    expect(result.get(1n)).toBe(40n);
  });
});
