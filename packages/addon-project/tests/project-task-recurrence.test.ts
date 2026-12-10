import { describe, expect, test } from 'bun:test';
import {
  addRecurrencePeriod,
  checkRepeatInterval,
  checkRepeatUntilDate,
  computeNextOccurrenceStage,
  computePostponedDeadline,
  getLastTaskIdPerRecurrenceId,
  RECURRING_FIELDS_TO_COPY,
  RECURRING_FIELDS_TO_POSTPONE,
  shouldCreateOccurrence,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_task_recurrence.py.
//   _check_repeat_interval :29-32, _check_repeat_until_date :34-38,
//   _get_recurring_fields_to_copy :40-44,
//   _get_recurring_fields_to_postpone :46-50,
//   _get_last_task_id_per_recurrence_id :52-60, _get_recurrence_delta :62-65,
//   should_create_occurrence :71-78, create values :90-122.
// Odoo cases: tests/test_project_recurrence.py:95-98 (next deadline is the
// previous deadline plus interval * unit), :105-125 (until), :307-353
// (weekly batch).

describe('addRecurrencePeriod (_get_recurrence_delta, :62-65)', () => {
  test('days add one day per interval', () => {
    // test_project_recurrence.py:145-149 repeats every 5 days.
    expect(addRecurrencePeriod('2026-12-10', { repeatUnit: 'day', repeatInterval: 5 })).toBe(
      '2026-12-15',
    );
  });

  test('weeks are seven days per interval', () => {
    // test_project_recurrence.py:307-353: one week later, every level.
    expect(addRecurrencePeriod('2023-01-01', { repeatUnit: 'week', repeatInterval: 1 })).toBe(
      '2023-01-08',
    );
    expect(addRecurrencePeriod('2026-12-10', { repeatUnit: 'week', repeatInterval: 3 })).toBe(
      '2026-12-31',
    );
  });

  test('months clamp to the target month, like dateutil', () => {
    // test_project_recurrence.py:95-98: previous deadline + interval * unit.
    expect(addRecurrencePeriod('2024-01-31', { repeatUnit: 'month', repeatInterval: 1 })).toBe(
      '2024-02-29',
    );
    expect(addRecurrencePeriod('2023-01-31', { repeatUnit: 'month', repeatInterval: 1 })).toBe(
      '2023-02-28',
    );
  });

  test('a negative month count goes back with the same clamp', () => {
    expect(addRecurrencePeriod('2024-03-31', { repeatUnit: 'month', repeatInterval: -1 })).toBe(
      '2024-02-29',
    );
  });

  test('more than twelve months carries into the next year', () => {
    expect(addRecurrencePeriod('2024-01-01', { repeatUnit: 'month', repeatInterval: 13 })).toBe(
      '2025-02-01',
    );
  });

  test('years are twelve months and keep the leap-day clamp', () => {
    expect(addRecurrencePeriod('2024-02-29', { repeatUnit: 'year', repeatInterval: 1 })).toBe(
      '2025-02-28',
    );
    expect(addRecurrencePeriod('2024-01-01', { repeatUnit: 'year', repeatInterval: 2 })).toBe(
      '2026-01-01',
    );
  });
});

describe('shouldCreateOccurrence (should_create_occurrence, :71-78)', () => {
  const forever = {
    repeatType: 'forever' as const,
    repeatUnit: 'month' as const,
    repeatInterval: 1,
    dateDeadline: '2023-01-31' as const,
    repeatUntil: null,
  };

  test('a forever repeat always creates', () => {
    expect(shouldCreateOccurrence(forever)).toBe(true);
  });

  test('an until repeat without a deadline creates', () => {
    expect(shouldCreateOccurrence({ ...forever, repeatType: 'until', dateDeadline: null })).toBe(
      true,
    );
  });

  test('an until repeat without an end date creates none', () => {
    expect(shouldCreateOccurrence({ ...forever, repeatType: 'until' })).toBe(false);
  });

  test('the next date equal to the end date still creates', () => {
    // test_project_recurrence.py:105-125: until the end date.
    expect(
      shouldCreateOccurrence({
        ...forever,
        repeatType: 'until',
        repeatUnit: 'week',
        dateDeadline: '2023-01-01',
        repeatUntil: '2023-01-08',
      }),
    ).toBe(true);
  });

  test('the next date after the end date creates none', () => {
    expect(
      shouldCreateOccurrence({
        ...forever,
        repeatType: 'until',
        repeatUnit: 'week',
        dateDeadline: '2023-01-01',
        repeatUntil: '2023-01-07',
      }),
    ).toBe(false);
  });

  test('the month clamp decides the comparison', () => {
    const monthly = {
      ...forever,
      repeatType: 'until' as const,
      dateDeadline: '2024-01-31',
    };
    expect(shouldCreateOccurrence({ ...monthly, repeatUntil: '2024-02-29' })).toBe(true);
    expect(shouldCreateOccurrence({ ...monthly, repeatUntil: '2024-02-28' })).toBe(false);
  });
});

describe('checkRepeatInterval (_check_repeat_interval, :29-32)', () => {
  test('a positive interval passes', () => {
    expect(checkRepeatInterval([1])).toBeNull();
    expect(checkRepeatInterval([5, 2])).toBeNull();
  });

  test('zero and negative intervals are rejected', () => {
    expect(checkRepeatInterval([0])).toBe('The interval should be greater than 0');
    expect(checkRepeatInterval([-1])).toBe('The interval should be greater than 0');
    expect(checkRepeatInterval([2, 0])).toBe('The interval should be greater than 0');
  });

  test('a null interval is the empty Integer (0) and is rejected', () => {
    expect(checkRepeatInterval([null])).toBe('The interval should be greater than 0');
  });
});

describe('checkRepeatUntilDate (_check_repeat_until_date, :34-38)', () => {
  const today = '2026-12-10';

  test('a non-until repeat is not checked', () => {
    expect(
      checkRepeatUntilDate({ repeatType: 'forever', repeatUntil: '2020-01-01', today }),
    ).toBeNull();
  });

  test('a past end date is rejected', () => {
    expect(checkRepeatUntilDate({ repeatType: 'until', repeatUntil: '2026-12-09', today })).toBe(
      'The end date should be in the future',
    );
  });

  test('today passes, because Odoo only compares strictly before', () => {
    expect(checkRepeatUntilDate({ repeatType: 'until', repeatUntil: today, today })).toBeNull();
  });

  test('a future end date passes', () => {
    expect(
      checkRepeatUntilDate({ repeatType: 'until', repeatUntil: '2026-12-11', today }),
    ).toBeNull();
  });

  test('an unset end date is treated as unset (Odoo would raise)', () => {
    expect(checkRepeatUntilDate({ repeatType: 'until', repeatUntil: null, today })).toBeNull();
  });
});

describe('recurrence field lists (:40-50)', () => {
  test('the copied and postponed fields match the Odoo methods', () => {
    expect(RECURRING_FIELDS_TO_COPY).toEqual(['recurrence_id']);
    expect(RECURRING_FIELDS_TO_POSTPONE).toEqual(['date_deadline']);
  });
});

describe('getLastTaskIdPerRecurrenceId (:52-60)', () => {
  test('the id:max rows become a map', () => {
    expect(
      getLastTaskIdPerRecurrenceId([
        { recurrenceId: 3n, maxTaskId: 12n },
        { recurrenceId: 4n, maxTaskId: 9n },
      ]),
    ).toEqual(
      new Map([
        [3n, 12n],
        [4n, 9n],
      ]),
    );
  });

  test('no rows give an empty map', () => {
    expect(getLastTaskIdPerRecurrenceId([]).size).toBe(0);
  });
});

describe('computePostponedDeadline (create values, :115-118)', () => {
  test('an unset deadline stays unset', () => {
    expect(
      computePostponedDeadline({
        dateDeadline: null,
        repeatUnit: 'month',
        repeatInterval: 2,
      }),
    ).toBeNull();
  });

  test('the deadline moves by the recurrence period', () => {
    expect(
      computePostponedDeadline({
        dateDeadline: '2023-01-31',
        repeatUnit: 'month',
        repeatInterval: 2,
      }),
    ).toBe('2023-03-31');
  });
});

describe('computeNextOccurrenceStage (create values, :108)', () => {
  test('the first project stage wins', () => {
    expect(computeNextOccurrenceStage({ projectTypeIds: [5n, 6n], stageId: 9n })).toBe(5n);
  });

  test('without project stages the task stage is kept', () => {
    expect(computeNextOccurrenceStage({ projectTypeIds: [], stageId: 9n })).toBe(9n);
  });

  test('an empty stage stays null', () => {
    expect(computeNextOccurrenceStage({ projectTypeIds: [], stageId: null })).toBeNull();
  });
});
