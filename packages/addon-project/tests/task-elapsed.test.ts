import { describe, expect, test } from 'bun:test';

import { computeElapsed, computeSubtaskAllocatedHours } from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_task.py.
//   _compute_elapsed                 :618-644
//   _compute_subtask_allocated_hours  :652-654

const create = new Date('2026-01-05T08:00:00Z');
const assign = new Date('2026-01-06T12:00:00Z');
const end = new Date('2026-01-09T17:00:00Z');
const zeros = {
  workingHoursOpen: 0,
  workingDaysOpen: 0,
  workingHoursClose: 0,
  workingDaysClose: 0,
};

describe('computeElapsed', () => {
  test('a task without resource calendar measures nothing', () => {
    expect(
      computeElapsed({
        createDate: create,
        dateAssign: assign,
        dateEnd: end,
        hasResourceCalendar: false,
        getWorkDuration: () => {
          throw new Error('the calendar must not be asked');
        },
      }),
    ).toEqual(zeros);
  });

  test('a task without creation date measures nothing', () => {
    expect(
      computeElapsed({
        createDate: null,
        dateAssign: assign,
        dateEnd: end,
        hasResourceCalendar: true,
        getWorkDuration: () => {
          throw new Error('the calendar must not be asked');
        },
      }),
    ).toEqual(zeros);
  });

  test('assignment and end dates convert the span since creation', () => {
    expect(
      computeElapsed({
        createDate: create,
        dateAssign: assign,
        dateEnd: end,
        hasResourceCalendar: true,
        getWorkDuration: (start, stop) =>
          stop === assign ? { hours: 6, days: 1 } : { hours: 30, days: 4 },
      }),
    ).toEqual({
      workingHoursOpen: 6,
      workingDaysOpen: 1,
      workingHoursClose: 30,
      workingDaysClose: 4,
    });
  });

  test('a missing assignment date leaves the open values at 0', () => {
    expect(
      computeElapsed({
        createDate: create,
        dateAssign: null,
        dateEnd: end,
        hasResourceCalendar: true,
        getWorkDuration: () => ({ hours: 30, days: 4 }),
      }),
    ).toEqual({ ...zeros, workingHoursClose: 30, workingDaysClose: 4 });
  });

  test('a missing end date leaves the close values at 0', () => {
    expect(
      computeElapsed({
        createDate: create,
        dateAssign: assign,
        dateEnd: null,
        hasResourceCalendar: true,
        getWorkDuration: () => ({ hours: 6, days: 1 }),
      }),
    ).toEqual({ ...zeros, workingHoursOpen: 6, workingDaysOpen: 1 });
  });

  test('no dates needs no calendar conversion', () => {
    expect(
      computeElapsed({
        createDate: create,
        dateAssign: null,
        dateEnd: null,
        hasResourceCalendar: true,
      }),
    ).toEqual(zeros);
  });

  test('a measured span requires the calendar conversion', () => {
    expect(() =>
      computeElapsed({
        createDate: create,
        dateAssign: assign,
        dateEnd: null,
        hasResourceCalendar: true,
      }),
    ).toThrow('working duration is required for a task with a calendar');
  });

  test('the conversion gets the creation date and the stop date', () => {
    const spans: string[] = [];
    computeElapsed({
      createDate: create,
      dateAssign: assign,
      dateEnd: end,
      hasResourceCalendar: true,
      getWorkDuration: (start, stop) => {
        spans.push(`${start.toISOString()} -> ${stop.toISOString()}`);
        return { hours: 0, days: 0 };
      },
    });
    expect(spans).toEqual([
      `${create.toISOString()} -> ${assign.toISOString()}`,
      `${create.toISOString()} -> ${end.toISOString()}`,
    ]);
  });
});

describe('computeSubtaskAllocatedHours', () => {
  test('the hours of every direct sub-task are summed', () => {
    expect(computeSubtaskAllocatedHours([2.5, 1, 0.25])).toBe(3.75);
  });

  test('a task without sub-tasks allocates 0', () => {
    expect(computeSubtaskAllocatedHours([])).toBe(0);
  });
});
