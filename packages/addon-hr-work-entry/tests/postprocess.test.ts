// Cases derived from Odoo 20 hr_version.py:652-750 (pinned 67611077d3ee).
// _get_work_days_data_by_period is fed with the interval builder output the
// caller supplies; the Odoo test_work_entry_version_changed_after_generation
// cases (:327-461) exercise it through generate_work_entries, whose period
// clipping is out of this slice.

import { describe, expect, test } from 'bun:test';
import type { WorkDaysEmployee, WorkDaysPeriod, WorkEntryVal } from '../index';
import {
  enrichWorkEntryVal,
  generateWorkEntriesPostprocessAdaptToCalendar,
  getWorkDaysDataByPeriod,
  getWorkEntryMergeKey,
  periodKey,
} from '../index';
import { attendance, utc } from './fixtures';

const absenceType = { id: 20n, code: 'LEAVE', countryCode: null, countAs: 'absence' };
const workType = { id: 10n, code: 'WORK', countryCode: null, countAs: 'working_time' };
const typeOf = (id: bigint) => [absenceType, workType].find((type) => type.id === id);

describe('_get_work_entry_merge_key', () => {
  const value = {
    date: '2024-01-01',
    workEntryTypeId: 10n,
    employeeId: 7n,
    versionId: 8n,
    companyId: 1n,
  };

  test('the key joins date, type, employee, version and company', () => {
    expect(getWorkEntryMergeKey(value)).toBe('2024-01-01|10|7|8|1');
  });

  test('an unset type or company is the empty component', () => {
    expect(getWorkEntryMergeKey({ date: '2024-01-01', employeeId: 7n, versionId: 8n })).toBe(
      '2024-01-01||7|8|',
    );
  });

  test('each component keeps values apart', () => {
    const base = getWorkEntryMergeKey(value);
    expect(getWorkEntryMergeKey({ ...value, date: '2024-01-02' })).not.toBe(base);
    expect(getWorkEntryMergeKey({ ...value, workEntryTypeId: 11n })).not.toBe(base);
    expect(getWorkEntryMergeKey({ ...value, employeeId: 9n })).not.toBe(base);
    expect(getWorkEntryMergeKey({ ...value, versionId: 9n })).not.toBe(base);
    expect(getWorkEntryMergeKey({ ...value, companyId: 2n })).not.toBe(base);
  });

  test('the required keys throw when missing, like Odoo KeyError', () => {
    expect(() => getWorkEntryMergeKey({ employeeId: 1n, versionId: 1n })).toThrow("Missing 'date'");
    expect(() => getWorkEntryMergeKey({ date: '2024-01-01', versionId: 1n })).toThrow(
      "Missing 'employee_id'",
    );
    expect(() => getWorkEntryMergeKey({ date: '2024-01-01', employeeId: 1n })).toThrow(
      "Missing 'version_id'",
    );
  });
});

describe('_generate_work_entries_postprocess_adapt_to_calendar', () => {
  test('absence types are computed from the calendar', () => {
    expect(
      generateWorkEntriesPostprocessAdaptToCalendar(
        { workEntryTypeId: 20n, dateStart: utc(2024, 0, 1), dateStop: utc(2024, 0, 2) },
        typeOf,
      ),
    ).toBe(true);
  });

  test('working-time types use the real span', () => {
    expect(generateWorkEntriesPostprocessAdaptToCalendar({ workEntryTypeId: 10n }, typeOf)).toBe(
      false,
    );
  });

  test('a value without a work entry type is not calendar adapted', () => {
    expect(generateWorkEntriesPostprocessAdaptToCalendar({}, typeOf)).toBe(false);
  });
});

describe('_enrich_work_entry_val', () => {
  test('the base hook is a no-op returning the value', () => {
    const value = { date: '2024-01-01', duration: 8 };
    expect(enrichWorkEntryVal(value)).toBe(value);
    expect(value).toEqual({ date: '2024-01-01', duration: 8 });
  });

  test('an extension hook modifies the value in place', () => {
    const value: WorkEntryVal = { date: '2024-01-01', duration: 8 };
    enrichWorkEntryVal(value, (val) => {
      val.trimmedDuration = 7.5;
    });
    expect(value.trimmedDuration).toBe(7.5);
  });
});

describe('_get_work_days_data_by_period', () => {
  const calendar = { id: 1n, hoursPerDay: 8 };
  const employee = (id: bigint, resourceTz = 'UTC'): WorkDaysEmployee => ({
    id,
    resourceId: id,
    resourceTz,
    calendarIds: [1n],
  });
  const monday: WorkDaysPeriod = {
    start: utc(2025, 10, 3),
    stop: utc(2025, 10, 4),
    employees: [employee(101n), employee(102n)],
  };
  const tuesday: WorkDaysPeriod = {
    start: utc(2025, 10, 4),
    stop: utc(2025, 10, 5),
    employees: [employee(101n), employee(102n)],
  };
  const mondayIntervals = [
    [utc(2025, 10, 3, 8), utc(2025, 10, 3, 12), attendance(1n)],
    [utc(2025, 10, 3, 13), utc(2025, 10, 3, 17), attendance(2n)],
  ] as const;
  const tuesdayIntervals = [
    [utc(2025, 10, 4, 8), utc(2025, 10, 4, 12), attendance(3n)],
    [utc(2025, 10, 4, 13), utc(2025, 10, 4, 17), attendance(4n)],
  ] as const;

  test('the intervals are computed once and clipped per period', () => {
    let calls = 0;
    const result = getWorkDaysDataByPeriod({
      calendar,
      periods: [monday, tuesday],
      isFlexible: () => false,
      attendanceIntervals: () => {
        calls += 1;
        return [...mondayIntervals, ...tuesdayIntervals];
      },
      workDaysDataBatch: () => {
        throw new Error('the shared-interval path must not call the batch');
      },
    });
    expect(calls).toBe(1);
    expect(result.get(periodKey(monday))?.get(101n)).toEqual({ days: 1, hours: 8 });
    expect(result.get(periodKey(monday))?.get(102n)).toEqual({ days: 1, hours: 8 });
    expect(result.get(periodKey(tuesday))?.get(101n)).toEqual({ days: 1, hours: 8 });
  });

  test('a period overlapping part of an attendance is clipped', () => {
    const short = {
      start: utc(2025, 10, 3, 12),
      stop: utc(2025, 10, 3, 14),
      employees: [employee(101n)],
    };
    const result = getWorkDaysDataByPeriod({
      calendar,
      periods: [short, tuesday],
      isFlexible: () => false,
      attendanceIntervals: () => [...mondayIntervals, ...tuesdayIntervals],
      workDaysDataBatch: () => new Map(),
    });
    expect(result.get(periodKey(short))?.get(101n)).toEqual({ days: 0.5, hours: 1 });
  });

  test('the reference hours override changes the day count', () => {
    const result = getWorkDaysDataByPeriod({
      calendar: { ...calendar, referenceHoursPerDay: () => 12 },
      periods: [monday, tuesday],
      isFlexible: () => false,
      attendanceIntervals: () => [...mondayIntervals, ...tuesdayIntervals],
      workDaysDataBatch: () => new Map(),
    });
    // 8h is at most 3/4 of the 12h reference, so each day counts 0.5.
    expect(result.get(periodKey(monday))?.get(101n)).toEqual({ days: 0.5, hours: 8 });
  });

  test('one period delegates to the work days batch', () => {
    const seen: bigint[] = [];
    const result = getWorkDaysDataByPeriod({
      calendar,
      periods: [monday],
      isFlexible: () => false,
      attendanceIntervals: () => [],
      workDaysDataBatch: (period, calendarId) => {
        seen.push(calendarId as bigint);
        return new Map([[101n, { days: 2, hours: 16 }]]);
      },
    });
    expect(seen).toEqual([1n]);
    expect(result.get(periodKey(monday))?.get(101n)).toEqual({ days: 2, hours: 16 });
  });

  test('a flexible calendar delegates each period', () => {
    let calls = 0;
    getWorkDaysDataByPeriod({
      calendar,
      periods: [monday, tuesday],
      isFlexible: () => true,
      attendanceIntervals: () => [],
      workDaysDataBatch: () => {
        calls += 1;
        return new Map();
      },
    });
    expect(calls).toBe(2);
  });

  test('without a calendar each period is delegated', () => {
    let calls = 0;
    getWorkDaysDataByPeriod({
      calendar: null,
      periods: [monday, tuesday],
      isFlexible: () => false,
      attendanceIntervals: () => [],
      workDaysDataBatch: (_period, calendarId) => {
        expect(calendarId).toBeNull();
        calls += 1;
        return new Map();
      },
    });
    expect(calls).toBe(2);
  });
});
