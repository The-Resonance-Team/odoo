import { describe, expect, test } from 'bun:test';

import {
  addCalendarDays,
  filterAttendancesByDate,
  getAttendancesByDate,
  getAttendancesToUnlink,
  getDefaultAttendanceIds,
  matchesAttendanceDate,
} from '../index';

// Odoo 20 source:
//   odoo-old/addons/resource/models/resource_calendar_attendance.py
//     _filter_by_date          :390-411
//     _to_dict_fields/_to_dict :364-380
//   odoo-old/addons/resource/models/resource_calendar.py
//     _get_attendances_to_unlink :124-137
//     _get_default_attendance_ids:875-889
//     _get_attendances_by_date   :1091-1133

describe('matchesAttendanceDate (_filter_by_date, :390-411)', () => {
  test('an undated attendance matches its weekday', () => {
    const monday = { dayofweek: '0' };
    expect(matchesAttendanceDate(monday, '2026-01-05')).toBe(true); // Monday
    expect(matchesAttendanceDate(monday, '2026-01-06')).toBe(false); // Tuesday
    expect(matchesAttendanceDate(monday, '2026-01-11')).toBe(false); // Sunday
  });

  test('a dated one-off attendance matches only its date', () => {
    const adHoc = { date: '2025-01-01' };
    expect(matchesAttendanceDate(adHoc, '2025-01-01')).toBe(true);
    expect(matchesAttendanceDate(adHoc, '2025-01-02')).toBe(false);
  });

  test('a daily recurrence matches every interval-th day inside its range', () => {
    const attendance = {
      date: '2025-01-02',
      recurrency: true,
      recurrencyType: 'days' as const,
      recurrencyInterval: 2,
      recurrencyUntil: '2025-01-25',
    };
    expect(matchesAttendanceDate(attendance, '2025-01-02')).toBe(true);
    expect(matchesAttendanceDate(attendance, '2025-01-03')).toBe(false);
    expect(matchesAttendanceDate(attendance, '2025-01-04')).toBe(true);
    expect(matchesAttendanceDate(attendance, '2025-01-01')).toBe(false); // before
    expect(matchesAttendanceDate(attendance, '2025-01-26')).toBe(false); // after
  });

  test('a weekly recurrence matches every interval-th week', () => {
    const attendance = {
      date: '2025-01-01',
      recurrency: true,
      recurrencyType: 'weeks' as const,
      recurrencyInterval: 2,
      recurrencyUntil: '2025-02-28',
    };
    expect(matchesAttendanceDate(attendance, '2025-01-01')).toBe(true);
    expect(matchesAttendanceDate(attendance, '2025-01-08')).toBe(false);
    expect(matchesAttendanceDate(attendance, '2025-01-15')).toBe(true);
    expect(matchesAttendanceDate(attendance, '2025-01-22')).toBe(false);
  });

  test('an excluded occurrence does not match (Odoo test_exclusion_first_occurence)', () => {
    // test_variable_resource_calendar.py:311-325.
    const attendance = {
      date: '2025-01-01',
      recurrency: true,
      recurrencyType: 'days' as const,
      recurrencyInterval: 1,
      recurrencyUntil: '9999-12-31',
      recurrencyExcludedOccurences: ['2025-01-01'],
    };
    expect(filterAttendancesByDate([attendance], '2025-01-01')).toEqual([]);
    expect(filterAttendancesByDate([attendance], '2025-01-02')).toEqual([attendance]);
  });

  test('the additional filter is applied first', () => {
    const attendance = { dayofweek: '0', durationBased: true };
    expect(matchesAttendanceDate(attendance, '2026-01-05', (a) => a.durationBased === true)).toBe(
      true,
    );
    expect(matchesAttendanceDate(attendance, '2026-01-05', (a) => a.durationBased === false)).toBe(
      false,
    );
  });
});

describe('getAttendancesByDate (_get_attendances_by_date, :1091-1133)', () => {
  // Odoo case: test_variable_resource_calendar.py:23-51
  // (test_attendance_intervals_batch_variable_calendar).
  const start = '0001-01-01';
  const attendances = [0, 1, 2, 3, 4].flatMap((day) =>
    [0, 1].flatMap((week) =>
      [8, 13].map((hour) => ({
        date: addCalendarDays(start, day + week * 7),
        hourFrom: hour,
        hourTo: hour + 4,
        recurrency: true,
        recurrencyType: 'weeks' as const,
        recurrencyInterval: 2,
        recurrencyUntil: '9999-12-31',
      })),
    ),
  );

  test('recurring attendances are placed on the days of their occurrences', () => {
    const byDate = getAttendancesByDate(attendances, '2025-11-10', '2025-11-20');
    // One key per day of the range.
    expect([...byDate.keys()]).toHaveLength(11);
    const all = [...byDate.values()].flat();
    expect(all).toHaveLength(18);
    expect(byDate.get('2025-11-10')?.map((a) => [a.hourFrom, a.hourTo])).toEqual([
      [8, 12],
      [13, 17],
    ]);
    expect(byDate.get('2025-11-20')?.map((a) => [a.hourFrom, a.hourTo])).toEqual([
      [8, 12],
      [13, 17],
    ]);
    expect(byDate.get('2025-11-15')).toEqual([]); // Saturday
    expect(byDate.get('2025-11-16')).toEqual([]); // Sunday
  });

  test('fixed weekly attendances apply on their weekday', () => {
    const monday = { dayofweek: '0', hourFrom: 8, hourTo: 12 };
    const tuesday = { dayofweek: '1', hourFrom: 9, hourTo: 17 };
    const byDate = getAttendancesByDate([monday, tuesday], '2026-01-05', '2026-01-07');
    expect(byDate.get('2026-01-05')).toEqual([monday]);
    expect(byDate.get('2026-01-06')).toEqual([tuesday]);
    expect(byDate.get('2026-01-07')).toEqual([]);
  });

  test('a dated one-off is only on its day', () => {
    const adHoc = { date: '2026-01-06', hourFrom: 8, hourTo: 12 };
    const byDate = getAttendancesByDate([adHoc], '2026-01-05', '2026-01-07');
    expect(byDate.get('2026-01-05')).toEqual([]);
    expect(byDate.get('2026-01-06')).toEqual([adHoc]);
    expect(byDate.get('2026-01-07')).toEqual([]);
  });

  test('the domain predicate filters the values like the search', () => {
    const monday = { dayofweek: '0', durationHours: 2 };
    const tuesday = { dayofweek: '1', durationHours: 6 };
    const byDate = getAttendancesByDate(
      [monday, tuesday],
      '2026-01-05',
      '2026-01-06',
      (a) => (a.durationHours ?? 0) > 3,
    );
    expect(byDate.get('2026-01-05')).toEqual([]);
    expect(byDate.get('2026-01-06')).toEqual([tuesday]);
  });
});

describe('getAttendancesToUnlink (_get_attendances_to_unlink, :124-137)', () => {
  // Odoo case: test_variable_resource_calendar.py:103-132 (test_change_calendar_type).
  const weekly = [0, 1, 2, 3, 4].map((day) => ({
    dayofweek: String(day),
    hourFrom: 8,
    hourTo: 12,
  }));
  const adHoc = { date: '2025-01-01', hourFrom: 8, hourTo: 17 };

  test('a fixed calendar drops dated lines', () => {
    expect(getAttendancesToUnlink([...weekly, adHoc], 'fixed')).toEqual([adHoc]);
  });

  test('a variable calendar drops undated lines', () => {
    expect(getAttendancesToUnlink([...weekly, adHoc], 'variable')).toEqual(weekly);
  });

  test('an undefined calendar drops everything', () => {
    expect(getAttendancesToUnlink([...weekly, adHoc], 'undefined')).toHaveLength(6);
  });

  test('the next calendar type takes precedence', () => {
    expect(getAttendancesToUnlink([...weekly, adHoc], 'fixed', 'variable')).toEqual(weekly);
  });
});

describe('getDefaultAttendanceIds (_get_default_attendance_ids, :875-889)', () => {
  test('without a company calendar: five duration-based 8-hour days', () => {
    expect(getDefaultAttendanceIds()).toEqual([
      { operation: 'clear' },
      ...[0, 1, 2, 3, 4].map((dayofweek) => ({
        operation: 'create' as const,
        values: { dayofweek: String(dayofweek), durationHours: 8, hourFrom: 0, hourTo: 0 },
      })),
    ]);
    expect(getDefaultAttendanceIds(null)).toHaveLength(6);
  });

  test('a fixed company calendar is copied', () => {
    // Odoo case: hr_work_entry/tests/test_work_entry_type.py:164-185
    // (test_get_default_attendance_ids_transfers_work_entry_type): every field
    // read by _to_dict is carried over, including extension fields.
    const values = [
      { dayofweek: '0', hourFrom: 8, hourTo: 12, durationHours: 4, sequence: 10 },
      { dayofweek: '1', hourFrom: 8, hourTo: 16, durationHours: 8, sequence: 20 },
    ];
    expect(getDefaultAttendanceIds({ calendarType: 'fixed', attendances: values })).toEqual([
      { operation: 'clear' },
      { operation: 'create', values: values[0] },
      { operation: 'create', values: values[1] },
    ]);
  });

  test('a variable or empty company calendar falls back to the five days', () => {
    const variable = getDefaultAttendanceIds({
      calendarType: 'variable',
      attendances: [{ dayofweek: '0', hourFrom: 8, hourTo: 12 }],
    });
    expect(variable).toHaveLength(6);
    expect(variable[1]).toEqual({
      operation: 'create',
      values: { dayofweek: '0', durationHours: 8, hourFrom: 0, hourTo: 0 },
    });
    expect(getDefaultAttendanceIds({ calendarType: 'fixed', attendances: [] })).toHaveLength(6);
  });
});
