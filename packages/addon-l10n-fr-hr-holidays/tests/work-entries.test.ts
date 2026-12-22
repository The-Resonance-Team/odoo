import { describe, expect, test } from 'bun:test';

import type { FrenchWorkEntryLeave, FrenchWorkEntryVersion, WorkEntryValue } from '../index';
import { fillFrenchWorkEntryGaps, isFrenchVersion } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_version.py
//   _get_version_work_entries_values :12-53
// Odoo case: addons/l10n_fr_hr_holidays/tests/test_french_work_entries.py
//   test_fill_gaps (company Mon-Fri 8-12/13-17, employee Mon and Wed only,
//   leave Mon-Wed pushed to Friday).
// The company attendance intervals come from
// resource.calendar._attendance_intervals_batch, which is the caller's.

const version: FrenchWorkEntryVersion = { id: 11n, employeeId: 1n, companyId: 1n, tz: 'UTC' };

function leave(overrides: Partial<FrenchWorkEntryLeave> = {}): FrenchWorkEntryLeave {
  return {
    id: 1n,
    employeeId: 1n,
    dateFrom: new Date('2021-09-06T08:00:00Z'),
    dateTo: new Date('2021-09-10T17:00:00Z'),
    workEntryTypeId: 5n,
    ...overrides,
  };
}

function entry(dateStart: string, dateStop: string): WorkEntryValue {
  return { dateStart: new Date(dateStart), dateStop: new Date(dateStop) };
}

/** The Monday and Wednesday work entries of the employee. */
function baseValues(): WorkEntryValue[] {
  return [
    entry('2021-09-06T08:00:00Z', '2021-09-06T12:00:00Z'),
    entry('2021-09-06T13:00:00Z', '2021-09-06T17:00:00Z'),
    entry('2021-09-08T08:00:00Z', '2021-09-08T12:00:00Z'),
    entry('2021-09-08T13:00:00Z', '2021-09-08T17:00:00Z'),
  ];
}

/** Company attendance intervals (8-12 / 13-17) for the weekdays [from, to]. */
function companyIntervals(from: number, to: number): (readonly [Date, Date])[] {
  const intervals: (readonly [Date, Date])[] = [];
  for (let day = from; day <= to; day += 1) {
    const date = `2021-09-${String(day).padStart(2, '0')}`;
    intervals.push([new Date(`${date}T08:00:00Z`), new Date(`${date}T12:00:00Z`)]);
    intervals.push([new Date(`${date}T13:00:00Z`), new Date(`${date}T17:00:00Z`)]);
  }
  return intervals;
}

describe('fillFrenchWorkEntryGaps (_get_version_work_entries_values, :12-53)', () => {
  test('gaps of the company week are filled with the leave type (test_fill_gaps)', () => {
    const plan = fillFrenchWorkEntryGaps({
      baseValues: baseValues(),
      versions: [version],
      leavesByEmployee: new Map([[1n, [leave()]]]),
      companyAttendanceIntervals: new Map([[1n, companyIntervals(6, 10)]]),
      rangeStart: new Date('2021-09-06T00:00:00Z'),
      rangeEnd: new Date('2021-09-10T23:59:59Z'),
    });
    // 4 employee entries + 6 gap entries (Tue, Thu, Fri am+pm).
    expect(plan.values.length).toBe(10);
    expect(plan.appended.length).toBe(6);
    expect(plan.appended.map((value) => value.dateStart.toISOString())).toEqual([
      '2021-09-07T08:00:00.000Z',
      '2021-09-07T13:00:00.000Z',
      '2021-09-09T08:00:00.000Z',
      '2021-09-09T13:00:00.000Z',
      '2021-09-10T08:00:00.000Z',
      '2021-09-10T13:00:00.000Z',
    ]);
    expect(plan.appended[0]).toMatchObject({
      workEntryTypeId: 5n,
      employeeId: 1n,
      companyId: 1n,
      versionId: 11n,
      leaveIds: [1n],
    });
  });

  test('the gap filling does not go past the requested date (test_fill_gaps)', () => {
    const plan = fillFrenchWorkEntryGaps({
      baseValues: baseValues(),
      versions: [version],
      leavesByEmployee: new Map([[1n, [leave()]]]),
      companyAttendanceIntervals: new Map([[1n, companyIntervals(6, 9)]]),
      rangeStart: new Date('2021-09-06T00:00:00Z'),
      rangeEnd: new Date('2021-09-09T23:59:59Z'),
    });
    expect(plan.values.length).toBe(8);
    expect(plan.appended.length).toBe(4);
  });

  test('intervals are clipped to the leave range', () => {
    const plan = fillFrenchWorkEntryGaps({
      baseValues: [],
      versions: [version],
      leavesByEmployee: new Map([
        [
          1n,
          [
            leave({
              dateFrom: new Date('2021-09-06T08:00:00Z'),
              dateTo: new Date('2021-09-06T17:00:00Z'),
            }),
          ],
        ],
      ]),
      companyAttendanceIntervals: new Map([
        [1n, [[new Date('2021-09-05T20:00:00Z'), new Date('2021-09-06T10:00:00Z')]]],
      ]),
      rangeStart: new Date('2021-09-06T00:00:00Z'),
      rangeEnd: new Date('2021-09-06T23:59:59Z'),
    });
    expect(plan.appended).toEqual([
      {
        dateStart: new Date('2021-09-06T08:00:00Z'),
        dateStop: new Date('2021-09-06T10:00:00Z'),
        workEntryTypeId: 5n,
        employeeId: 1n,
        companyId: 1n,
        versionId: 11n,
        leaveIds: [1n],
      },
    ]);
  });

  test('employee dates grow with the appended values, as in Odoo', () => {
    const plan = fillFrenchWorkEntryGaps({
      baseValues: [entry('2021-09-06T08:00:00Z', '2021-09-06T12:00:00Z')],
      versions: [version],
      leavesByEmployee: new Map([
        [
          1n,
          [
            leave({
              id: 1n,
              dateFrom: new Date('2021-09-06T00:00:00Z'),
              dateTo: new Date('2021-09-07T23:59:59Z'),
            }),
          ],
        ],
      ]),
      companyAttendanceIntervals: new Map([
        [
          1n,
          [
            [new Date('2021-09-06T08:00:00Z'), new Date('2021-09-06T12:00:00Z')],
            [new Date('2021-09-07T08:00:00Z'), new Date('2021-09-07T12:00:00Z')],
          ],
        ],
      ]),
      rangeStart: new Date('2021-09-06T00:00:00Z'),
      rangeEnd: new Date('2021-09-07T23:59:59Z'),
    });
    expect(plan.appended.length).toBe(1);
    expect(plan.appended[0]?.dateStart).toEqual(new Date('2021-09-07T08:00:00Z'));
  });

  test('the local day in the version timezone decides, not the UTC day', () => {
    // 22:00Z is already Tuesday in Paris; the base entry's UTC day is Monday.
    const plan = fillFrenchWorkEntryGaps({
      baseValues: [entry('2021-09-06T22:00:00Z', '2021-09-06T23:00:00Z')],
      versions: [{ ...version, tz: 'Europe/Paris' }],
      leavesByEmployee: new Map([
        [
          1n,
          [
            leave({
              dateFrom: new Date('2021-09-06T00:00:00Z'),
              dateTo: new Date('2021-09-07T00:00:00Z'),
            }),
          ],
        ],
      ]),
      companyAttendanceIntervals: new Map([
        [1n, [[new Date('2021-09-06T22:00:00Z'), new Date('2021-09-06T23:00:00Z')]]],
      ]),
      rangeStart: new Date('2021-09-06T00:00:00Z'),
      rangeEnd: new Date('2021-09-07T00:00:00Z'),
    });
    expect(plan.appended.length).toBe(1);
  });
});

describe('isFrenchVersion (fr_versions filter, :16)', () => {
  test('a French company with another schedule', () => {
    expect(
      isFrenchVersion({ companyCountryCode: 'FR', versionCalendarId: 2n, companyCalendarId: 1n }),
    ).toBe(true);
  });

  test('another country or the same schedule is excluded', () => {
    expect(
      isFrenchVersion({ companyCountryCode: 'BE', versionCalendarId: 2n, companyCalendarId: 1n }),
    ).toBe(false);
    expect(
      isFrenchVersion({ companyCountryCode: 'FR', versionCalendarId: 1n, companyCalendarId: 1n }),
    ).toBe(false);
  });
});
