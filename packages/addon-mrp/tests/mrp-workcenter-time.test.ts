import { describe, expect, test } from 'bun:test';

import {
  computeProductivityDuration,
  convertToDuration,
  findDuplicateOpenTimeLogUserIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workcenter.py:498-511,554-560,583-592.

describe('convertToDuration', () => {
  // _convert_to_duration, mrp_workcenter.py:498-511.
  test('a non-productive loss on a calendar workcenter uses working hours', () => {
    expect(
      convertToDuration([{ lossType: 'availability', elapsedMinutes: 5, calendarWorkHours: 1 }]),
    ).toBe(60);
  });

  test('productive and performance losses use elapsed time even with a calendar', () => {
    expect(
      convertToDuration([{ lossType: 'productive', elapsedMinutes: 5, calendarWorkHours: 1 }]),
    ).toBe(5);
    expect(
      convertToDuration([{ lossType: 'performance', elapsedMinutes: 5, calendarWorkHours: 1 }]),
    ).toBe(5);
  });

  test('the longest loss wins', () => {
    expect(
      convertToDuration([
        { lossType: 'availability', elapsedMinutes: 5, calendarWorkHours: 0.25 },
        { lossType: 'quality', elapsedMinutes: 20, calendarWorkHours: null },
      ]),
    ).toBe(20);
  });

  test('the result is rounded to two digits', () => {
    expect(
      convertToDuration([{ lossType: 'quality', elapsedMinutes: 1.239, calendarWorkHours: null }]),
    ).toBe(1.24);
  });
});

describe('computeProductivityDuration', () => {
  // _compute_duration, mrp_workcenter.py:554-560.
  const losses = [{ lossType: 'quality', elapsedMinutes: 0, calendarWorkHours: null }];

  test('without both dates the duration is zero', () => {
    expect(computeProductivityDuration({ dateStart: null, dateEnd: new Date(0), losses })).toBe(0);
    expect(computeProductivityDuration({ dateStart: new Date(0), dateEnd: null, losses })).toBe(0);
  });

  test('the elapsed time is used without a calendar', () => {
    expect(
      computeProductivityDuration({
        dateStart: new Date('2024-01-01T00:00:00Z'),
        dateEnd: new Date('2024-01-01T00:30:00Z'),
        losses,
      }),
    ).toBe(30);
  });

  test('calendar working hours replace the elapsed time', () => {
    expect(
      computeProductivityDuration({
        dateStart: new Date('2024-01-01T00:00:00Z'),
        dateEnd: new Date('2024-01-01T00:30:00Z'),
        losses: [{ lossType: 'availability', elapsedMinutes: 0, calendarWorkHours: 0.25 }],
      }),
    ).toBe(15);
  });

  test('microseconds (milliseconds) are stripped from both dates', () => {
    // 59.2 real seconds cross a second boundary after truncation: 60 seconds.
    expect(
      computeProductivityDuration({
        dateStart: new Date('2024-01-01T00:00:00.900Z'),
        dateEnd: new Date('2024-01-01T00:01:00.100Z'),
        losses,
      }),
    ).toBe(1);
  });
});

describe('findDuplicateOpenTimeLogUserIds', () => {
  // _check_open_time_ids, mrp_workcenter.py:583-592.
  test('a user with two open logs on the workorder is reported once', () => {
    expect(
      findDuplicateOpenTimeLogUserIds([
        { userId: 1n, dateEnd: null },
        { userId: 2n, dateEnd: null },
        { userId: 1n, dateEnd: null },
        { userId: 1n, dateEnd: new Date() },
      ]),
    ).toEqual([1n]);
  });

  test('no duplicate is an empty list', () => {
    expect(
      findDuplicateOpenTimeLogUserIds([
        { userId: 1n, dateEnd: null },
        { userId: 2n, dateEnd: null },
      ]),
    ).toEqual([]);
  });

  test('a missing user is a group of its own', () => {
    expect(
      findDuplicateOpenTimeLogUserIds([
        { userId: null, dateEnd: null },
        { userId: null, dateEnd: null },
      ]),
    ).toEqual([null]);
  });
});
