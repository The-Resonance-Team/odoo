import { describe, expect, test } from 'bun:test';

import {
  applySandwichRule,
  applySandwichToDurations,
  countAdjacentNonWorking,
  countDaysBySandwichPolicy,
  findLinkedLeave,
  groupPublicHolidayDatesByCompany,
  localDateAt,
  maxAllowedAbsenceHours,
  prepareSandwichContext,
  sandwichPolicy,
  type PublicHolidayRecord,
} from '../index';
import { publicHoliday, sandwichLeave, weekdayCalendar } from './fixtures';

// Odoo 20 source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py
// and hr_work_entry_type.py; each case names the lines it pins.

describe('sandwich policy value (hr_work_entry_type.py:14-23)', () => {
  test('unset reads as full', () => {
    expect(sandwichPolicy(null)).toBe('full');
    expect(sandwichPolicy(undefined)).toBe('full');
    expect(sandwichPolicy('weekend')).toBe('weekend');
  });
});

describe('day counting (hr_leave.py:79-93, :180-200)', () => {
  const leave = sandwichLeave();
  const holiday = new Set(['2025-01-29']);

  test('count by policy over a fixed range', () => {
    // 2025-01-27 Monday to 2025-02-02 Sunday: 5 working days, 1 holiday, 2 weekend days.
    expect(countDaysBySandwichPolicy(leave, '2025-01-27', '2025-02-02', holiday)).toBe(7);
    expect(
      countDaysBySandwichPolicy(
        sandwichLeave({ sandwichPolicy: 'weekend' }),
        '2025-01-27',
        '2025-02-02',
        holiday,
      ),
    ).toBe(6);
    expect(
      countDaysBySandwichPolicy(
        sandwichLeave({ sandwichPolicy: 'public_holiday' }),
        '2025-01-27',
        '2025-02-02',
        holiday,
      ),
    ).toBe(5);
  });

  test('the walk stops before the first working day', () => {
    // From Saturday, the walk starts on Sunday: one day, then Monday stops it.
    expect(countAdjacentNonWorking(leave, '2025-01-18', holiday)).toBe(1);
    // From Friday, the walk starts on Saturday: the weekend is counted.
    expect(countAdjacentNonWorking(leave, '2025-01-17', holiday)).toBe(2);
    // From Thursday, the first day (Friday) is working: nothing to count.
    expect(countAdjacentNonWorking(leave, '2025-01-16', holiday)).toBe(0);
  });

  test('include_start walks from the start day itself', () => {
    // The subtract branch of the start edge walks forward, not backward (:232-234).
    expect(countAdjacentNonWorking(leave, '2025-01-18', holiday, { includeStart: true })).toBe(2);
    expect(
      countAdjacentNonWorking(leave, '2025-01-18', holiday, {
        reverse: true,
        includeStart: true,
      }),
    ).toBe(1);
  });

  test('at most 30 days are walked', () => {
    const neverWorking = sandwichLeave({ calendar: weekdayCalendar([]) });
    expect(countAdjacentNonWorking(neverWorking, '2025-01-01', new Set())).toBe(30);
  });
});

describe('linked leave search (hr_leave.py:95-105)', () => {
  const leave = sandwichLeave();
  const noHoliday = new Set<string>();

  test('returns the leave of the first working day', () => {
    const linked = sandwichLeave({ id: 2n, requestDateFrom: '2025-01-20' });
    expect(
      findLinkedLeave({
        startDate: '2025-01-18',
        publicHolidayDates: noHoliday,
        calendar: leave.calendar,
        leavesByDate: new Map([['2025-01-20', linked]]),
      })?.id,
    ).toBe(2n);
  });

  test('a non-full-day linked leave is ignored', () => {
    const linked = sandwichLeave({ id: 2n, numberOfHours: 2, defaultHours: 8 });
    expect(
      findLinkedLeave({
        startDate: '2025-01-18',
        publicHolidayDates: noHoliday,
        calendar: leave.calendar,
        leavesByDate: new Map([['2025-01-20', linked]]),
      }),
    ).toBeNull();
  });

  test('the walk is capped at 30 days', () => {
    const neverWorking = sandwichLeave({ calendar: weekdayCalendar([]) });
    const at30 = sandwichLeave({ id: 2n });
    const at31 = sandwichLeave({ id: 3n });
    expect(
      findLinkedLeave({
        startDate: '2025-01-01',
        publicHolidayDates: noHoliday,
        calendar: neverWorking.calendar,
        leavesByDate: new Map([
          ['2025-01-31', at30],
          ['2025-02-01', at31],
        ]),
      })?.id,
    ).toBe(2n);
  });
});

describe('the sandwich rule edges (hr_leave.py:202-244)', () => {
  const context = { leavesDatesByEmployee: new Map(), publicHolidaysDatesByCompany: new Map() };

  test('a weekend-only request returns 0', () => {
    expect(
      applySandwichRule(
        sandwichLeave({ requestDateFrom: '2025-01-18', requestDateTo: '2025-01-19' }),
        context,
      ),
    ).toBe(0);
  });

  test('a request without dates returns 0 (:204-205)', () => {
    expect(
      applySandwichRule(sandwichLeave({ requestDateFrom: null, requestDateTo: null }), context),
    ).toBe(0);
  });
});

describe('duration application (hr_leave.py:246-271)', () => {
  const base = new Map([[1n, { days: 1, hours: 8 }]]);
  const input = {
    excludedIds: [],
    siblingLeaves: [],
    publicHolidays: [],
    baseDurations: base,
    hasHrHolidaysUserRight: false,
  };

  test('an approved leave without the holidays group is left untouched', () => {
    const result = applySandwichToDurations({
      ...input,
      leaves: [
        sandwichLeave({
          state: 'validate',
          requestDateFrom: '2025-01-17',
          requestDateTo: '2025-01-20',
        }),
      ],
    });
    expect(result.get(1n)).toEqual({
      duration: { days: 1, hours: 8 },
      containsSandwichLeaves: null,
    });
  });

  test('with the group the approved leave is recomputed', () => {
    const result = applySandwichToDurations({
      ...input,
      hasHrHolidaysUserRight: true,
      leaves: [
        sandwichLeave({
          state: 'validate',
          requestDateFrom: '2025-01-17',
          requestDateTo: '2025-01-20',
        }),
      ],
    });
    expect(result.get(1n)).toEqual({
      duration: { days: 4, hours: 32 },
      containsSandwichLeaves: true,
    });
  });

  test('a leave without base days is left untouched', () => {
    const result = applySandwichToDurations({
      ...input,
      baseDurations: new Map([[1n, { days: 0, hours: 0 }]]),
      leaves: [sandwichLeave()],
    });
    expect(result.get(1n)?.containsSandwichLeaves).toBeNull();
  });

  test('a non-full-day request keeps its base duration with the flag off', () => {
    const result = applySandwichToDurations({
      ...input,
      baseDurations: new Map([[1n, { days: 0.5, hours: 4 }]]),
      leaves: [sandwichLeave({ requestDateFrom: '2025-01-17', requestDateTo: '2025-01-20' })],
    });
    expect(result.get(1n)).toEqual({
      duration: { days: 0.5, hours: 4 },
      containsSandwichLeaves: false,
    });
  });
});

describe('context preparation (hr_leave.py:122-178)', () => {
  test('keeps Indian sandwich leaves and full-day siblings', () => {
    const indian = sandwichLeave({ id: 1n });
    const foreign = sandwichLeave({ id: 2n, companyCountryCode: 'VN' });
    const notSandwich = sandwichLeave({ id: 3n, isSandwichLeave: false });
    const fullDaySibling = sandwichLeave({
      id: 4n,
      requestDateFrom: '2025-01-24',
      requestDateTo: '2025-01-25',
    });
    const partialSibling = sandwichLeave({ id: 5n, numberOfHours: 2 });
    const context = prepareSandwichContext({
      leaves: [indian, foreign, notSandwich],
      excludedIds: [1n],
      siblingLeaves: [fullDaySibling, partialSibling],
      publicHolidays: [],
    });
    expect(context.indianLeaves.map((leave) => leave.id)).toEqual([1n]);
    expect([...(context.leavesDatesByEmployee.get(10n)?.keys() ?? [])]).toEqual([
      '2025-01-24',
      '2025-01-25',
    ]);
  });

  test('without an Indian sandwich leave the maps are empty', () => {
    const context = prepareSandwichContext({
      leaves: [sandwichLeave({ isSandwichLeave: false })],
      excludedIds: [],
      siblingLeaves: [],
      publicHolidays: [],
    });
    expect(context.leavesDatesByEmployee.size).toBe(0);
    expect(context.publicHolidaysDatesByCompany.size).toBe(0);
  });
});

describe('public holiday days (hr_leave.py:129-130, :160-176)', () => {
  const holiday: PublicHolidayRecord = {
    id: 9n,
    companyId: 1n,
    dateFrom: new Date('2025-03-11T18:30:00Z'),
    dateTo: new Date('2025-03-12T18:29:59Z'),
  };

  test('the instant is read in the company timezone', () => {
    expect(localDateAt(holiday.dateFrom, 'Asia/Kolkata')).toBe('2025-03-12');
    expect(localDateAt(holiday.dateFrom, 'UTC')).toBe('2025-03-11');
  });

  test('a holiday spanning several local days fills each day', () => {
    const multi = publicHoliday(1n, '2025-01-26');
    const dates = groupPublicHolidayDatesByCompany({ publicHolidays: [multi] }).get(1n);
    expect([...(dates?.keys() ?? [])]).toEqual(['2025-01-26']);
  });

  test('the timezone falls back to context, user then UTC', () => {
    expect([
      ...(groupPublicHolidayDatesByCompany({ publicHolidays: [holiday], contextTz: 'Asia/Kolkata' })
        .get(1n)
        ?.keys() ?? []),
    ]).toEqual(['2025-03-12']);
    expect([
      ...(groupPublicHolidayDatesByCompany({ publicHolidays: [holiday], userTz: 'Asia/Kolkata' })
        .get(1n)
        ?.keys() ?? []),
    ]).toEqual(['2025-03-12']);
    expect([
      ...(groupPublicHolidayDatesByCompany({ publicHolidays: [holiday] })
        .get(1n)
        ?.keys() ?? []),
    ]).toEqual(['2025-03-11', '2025-03-12']);
  });
});

describe('maximum absence hours (hr_leave.py:348-352)', () => {
  test('a sandwich type allows at least the requested hours', () => {
    expect(maxAllowedAbsenceHours(8, true, 10)).toBe(10);
    expect(maxAllowedAbsenceHours(8, true, 5)).toBe(8);
    expect(maxAllowedAbsenceHours(8, false, 10)).toBe(8);
  });
});
