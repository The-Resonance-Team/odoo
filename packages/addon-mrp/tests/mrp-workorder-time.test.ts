import { describe, expect, test } from 'bun:test';

import { getActualDuration, getDuration, type TimeTrackingEntry } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workorder.py:684-693,
// 989-1004 and 1006-1015, with
// mrp_workcenter.py:498-511 (_convert_to_duration).
// Odoo case: mrp/tests/test_oee.py test_workcenter_oee (overlapping and
// non-overlapping productivity lines summed per loss type).

const now = new Date('2026-01-01T10:00:00Z');

function at(hours: number, minutes: number, seconds = 0): Date {
  return new Date(Date.UTC(2026, 0, 1, hours, minutes, seconds));
}

function entry(overrides: Partial<TimeTrackingEntry> = {}): TimeTrackingEntry {
  return {
    dateStart: at(10, 0),
    dateEnd: at(10, 10),
    lossType: 'productive',
    workcenterHasCalendar: false,
    ...overrides,
  };
}

describe('getDuration (get_duration :1006-1015, _intervals_duration :989-1004)', () => {
  test('no time entries give zero', () => {
    expect(getDuration([], now)).toBe(0);
  });

  test('overlapping intervals of one loss type are counted once', () => {
    expect(
      getDuration(
        [
          entry({ dateStart: at(10, 0), dateEnd: at(10, 10) }),
          entry({ dateStart: at(10, 5), dateEnd: at(10, 15) }),
        ],
        now,
      ),
    ).toBe(15);
  });

  test('adjacent intervals are merged', () => {
    expect(
      getDuration(
        [
          entry({ dateStart: at(10, 0), dateEnd: at(10, 10) }),
          entry({ dateStart: at(10, 10), dateEnd: at(10, 20) }),
        ],
        now,
      ),
    ).toBe(20);
  });

  test('different loss types are summed separately', () => {
    // Intervals only merge within a loss type group.
    expect(
      getDuration(
        [
          entry({ dateStart: at(10, 0), dateEnd: at(10, 10), lossType: 'productive' }),
          entry({ dateStart: at(10, 5), dateEnd: at(10, 15), lossType: 'performance' }),
        ],
        now,
      ),
    ).toBe(20);
  });

  test('a running timer uses now for its missing end', () => {
    expect(getDuration([entry({ dateStart: at(10, 0), dateEnd: null })], at(10, 5))).toBe(5);
  });

  test('a missing start uses now', () => {
    expect(getDuration([entry({ dateStart: null, dateEnd: at(10, 5) })], now)).toBe(5);
  });

  test('empty intervals are discarded', () => {
    expect(getDuration([entry({ dateStart: at(10, 0), dateEnd: at(10, 0) })], now)).toBe(0);
  });

  test('a calendar-based non-working loss uses the caller working hours', () => {
    // _convert_to_duration: workcenter._get_work_days_data_batch hours * 60.
    expect(
      getDuration(
        [
          entry({
            lossType: 'availability',
            workcenterHasCalendar: true,
            dateStart: at(10, 0),
            dateEnd: at(10, 30),
          }),
        ],
        now,
        { workingHours: () => 0.25 },
      ),
    ).toBe(15);
  });

  test('a calendar-based loss without working hours is a missing seam', () => {
    expect(() =>
      getDuration([entry({ lossType: 'availability', workcenterHasCalendar: true })], now),
    ).toThrow('working hours are required');
  });

  test('a non-working loss without a calendar counts elapsed time', () => {
    expect(
      getDuration(
        [
          entry({
            lossType: 'availability',
            workcenterHasCalendar: false,
            dateStart: at(10, 0),
            dateEnd: at(10, 30),
          }),
        ],
        now,
      ),
    ).toBe(30);
  });

  test('each merged interval is rounded to 2 digits with Python round', () => {
    // One second is 0.01666... -> 0.02.
    expect(getDuration([entry({ dateStart: at(10, 0), dateEnd: at(10, 0, 1) })], now)).toBe(0.02);
    // Merged first: two adjacent seconds are 0.0333... -> 0.03, not 0.02 + 0.02.
    expect(
      getDuration(
        [
          entry({ dateStart: at(10, 0), dateEnd: at(10, 0, 1) }),
          entry({ dateStart: at(10, 0, 1), dateEnd: at(10, 0, 2) }),
        ],
        now,
      ),
    ).toBe(0.03);
    // An exact tie rounds to even: 7.5 seconds is 0.125 -> 0.12.
    expect(
      getDuration(
        [entry({ dateStart: at(10, 0), dateEnd: new Date(at(10, 0).getTime() + 7500) })],
        now,
      ),
    ).toBe(0.12);
  });
});

describe('getActualDuration (_get_actual_duration :684-693)', () => {
  test('overlapping ended entries merge and are summed in hours', () => {
    expect(
      getActualDuration([
        { dateStart: at(10, 0), dateEnd: at(11, 0) },
        { dateStart: at(10, 30), dateEnd: at(11, 30) },
      ]),
    ).toBe(1.5);
  });

  test('the cutoff only keeps entries that ended before it', () => {
    const entries = [
      { dateStart: at(10, 0), dateEnd: at(11, 0) },
      { dateStart: at(10, 30), dateEnd: at(11, 30) },
    ];
    expect(getActualDuration(entries, at(11, 15))).toBe(1);
  });

  test('entries without an end are ignored', () => {
    expect(getActualDuration([{ dateStart: at(10, 0), dateEnd: null }])).toBe(0);
  });

  test('no entries give zero hours', () => {
    expect(getActualDuration([])).toBe(0);
  });
});
