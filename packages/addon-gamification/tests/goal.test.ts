import { describe, expect, test } from 'bun:test';

import {
  computeCompleteness,
  computeGoalColor,
  filterFormViews,
  goalWriteError,
  goalWriteValues,
  manualGoalAction,
  remindDelayWriteValues,
  shouldReportGoalProgress,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_goal.py.

const TODAY = '2021-06-15';

describe('computeCompleteness (gamification_goal.py:77-89)', () => {
  test('higher goals are a capped percentage', () => {
    expect(computeCompleteness(5, 10, 'higher')).toBe(50);
    expect(computeCompleteness(10, 10, 'higher')).toBe(100);
    expect(computeCompleteness(12, 10, 'higher')).toBe(100);
    expect(computeCompleteness(1, 3, 'higher')).toBe(33.33);
    expect(computeCompleteness(-1, 0, 'higher')).toBe(0);
  });

  test('lower goals are binary', () => {
    expect(computeCompleteness(5, 10, 'lower')).toBe(100);
    expect(computeCompleteness(10, 10, 'lower')).toBe(0);
    expect(computeCompleteness(12, 10, 'lower')).toBe(0);
  });
});

describe('computeGoalColor (gamification_goal.py:66-75)', () => {
  test('colors a closed goal updated after its end date', () => {
    expect(computeGoalColor('2021-06-01', '2021-06-02', 'failed')).toBe(2);
    expect(computeGoalColor('2021-06-01', '2021-06-02', 'reached')).toBe(5);
    expect(computeGoalColor('2021-06-01', '2021-06-02', 'inprogress')).toBe(0);
    expect(computeGoalColor('2021-06-03', '2021-06-02', 'failed')).toBe(0);
    expect(computeGoalColor(false, '2021-06-02', 'failed')).toBe(0);
    expect(computeGoalColor('2021-06-01', false, 'failed')).toBe(0);
  });
});

describe('goalWriteValues (gamification_goal.py:116-133)', () => {
  const base = {
    current: 5,
    targetGoal: 10,
    condition: 'higher' as const,
    endDate: false as const,
  };

  test('an unchanged value writes nothing', () => {
    expect(goalWriteValues(base, 5, TODAY)).toEqual({});
  });

  test('reaching the target sets the reached state without closing', () => {
    expect(goalWriteValues(base, 10, TODAY)).toEqual({ current: 10, state: 'reached' });
    expect(goalWriteValues({ ...base, condition: 'lower' }, 10, TODAY)).toEqual({
      current: 10,
      state: 'reached',
    });
  });

  test('a missed target after the end date fails and closes the goal', () => {
    expect(goalWriteValues({ ...base, endDate: '2021-06-14' }, 6, TODAY)).toEqual({
      current: 6,
      state: 'failed',
      closed: true,
    });
    expect(goalWriteValues({ ...base, endDate: '2021-06-15' }, 6, TODAY)).toEqual({ current: 6 });
  });
});

describe('remindDelayWriteValues (gamification_goal.py:91-114)', () => {
  test('a reminder is due after the delay', () => {
    expect(remindDelayWriteValues(3, '2021-06-11', TODAY)).toEqual({ toUpdate: true });
    expect(remindDelayWriteValues(3, '2021-06-13', TODAY)).toEqual({});
    expect(remindDelayWriteValues(0, '2021-01-01', TODAY)).toEqual({});
    expect(remindDelayWriteValues(3, false, TODAY)).toEqual({});
  });
});

describe('goalWriteError (gamification_goal.py:282-299)', () => {
  test('a started goal keeps its definition and user', () => {
    expect(goalWriteError('draft', { definitionId: true })).toBeNull();
    expect(goalWriteError('inprogress', { definitionId: true })).toBe('cannot_modify_started_goal');
    expect(goalWriteError('reached', { userId: true })).toBe('cannot_modify_started_goal');
    expect(goalWriteError('inprogress', {})).toBeNull();
  });
});

describe('shouldReportGoalProgress (gamification_goal.py:282-299)', () => {
  test('reports a non-zero current value on an onchange challenge', () => {
    expect(shouldReportGoalProgress(5, false, 'onchange')).toBe(true);
    expect(shouldReportGoalProgress(0, false, 'onchange')).toBe(false);
    expect(shouldReportGoalProgress(false, false, 'onchange')).toBe(false);
    expect(shouldReportGoalProgress(5, true, 'onchange')).toBe(false);
    expect(shouldReportGoalProgress(5, false, 'daily')).toBe(false);
    expect(shouldReportGoalProgress(5, false, false)).toBe(false);
  });
});

describe('get_action (gamification_goal.py:300-337)', () => {
  test('builds the manual goal wizard action', () => {
    expect(manualGoalAction(7, 'Timezone', 3)).toEqual({
      name: 'Update Timezone',
      id: 7,
      type: 'ir.actions.act_window',
      views: [[false, 'form']],
      target: 'new',
      context: { defaultGoalId: 7, defaultCurrent: 3 },
      resModel: 'gamification.goal.wizard',
    });
  });

  test('keeps only form views, or every view when there is none', () => {
    expect(
      filterFormViews([
        [1, 'list'],
        [2, 'form'],
        [3, 'kanban'],
      ]),
    ).toEqual([[2, 'form']]);
    expect(
      filterFormViews([
        [1, 'list'],
        [3, 'kanban'],
      ]),
    ).toEqual([
      [1, 'list'],
      [3, 'kanban'],
    ]);
  });
});
