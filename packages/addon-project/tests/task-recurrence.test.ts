import { describe, expect, test } from 'bun:test';

import { computeRecurringCount, computeRepeatValues } from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_task.py.
//   _compute_repeat          :540-551
//   _compute_recurring_count :554-560

describe('computeRepeatValues', () => {
  const recurrence = {
    repeatInterval: 2,
    repeatUnit: 'month',
    repeatType: 'until',
    repeatUntil: '2026-01-31',
  };
  const defaults = { repeatInterval: 1, repeatUnit: 'week', repeatType: 'forever' };
  const cleared = {
    repeatInterval: null,
    repeatUnit: null,
    repeatType: null,
    repeatUntil: null,
  };

  test('a task with a recurrence copies it', () => {
    expect(
      computeRepeatValues({
        recurrenceValues: recurrence,
        recurringTask: false,
        defaults,
      }),
    ).toEqual(recurrence);
  });

  test('the recurrence wins over the recurrent flag and defaults', () => {
    expect(
      computeRepeatValues({
        recurrenceValues: recurrence,
        recurringTask: true,
        defaults,
      }),
    ).toEqual(recurrence);
  });

  test('a recurrent task takes the field defaults', () => {
    expect(computeRepeatValues({ recurrenceValues: null, recurringTask: true, defaults })).toEqual({
      ...defaults,
      repeatUntil: null,
    });
  });

  test('a recurrent task without defaults has empty fields', () => {
    expect(
      computeRepeatValues({ recurrenceValues: null, recurringTask: true, defaults: {} }),
    ).toEqual(cleared);
  });

  test('any other task clears the four fields', () => {
    expect(computeRepeatValues({ recurrenceValues: null, recurringTask: false, defaults })).toEqual(
      cleared,
    );
  });
});

describe('computeRecurringCount', () => {
  const counts = new Map([
    [3, 5],
    [4, 1],
  ]);

  test('a task without recurrence counts 0', () => {
    expect(computeRecurringCount({ recurrenceId: null, countByRecurrenceId: counts })).toBe(0);
  });

  test('a recurring task counts the tasks sharing its recurrence', () => {
    expect(computeRecurringCount({ recurrenceId: 3, countByRecurrenceId: counts })).toBe(5);
  });

  test('a recurrence absent from the grouped counts is 0', () => {
    expect(computeRecurringCount({ recurrenceId: 9, countByRecurrenceId: counts })).toBe(0);
  });
});
