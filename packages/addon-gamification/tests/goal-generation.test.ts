import { describe, expect, test } from 'bun:test';

import { planChallengeGoals, type GoalGenerationInput } from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_challenge.py
// (_generate_goals_from_challenge :361-435).

const TODAY = '2021-06-15';

function input(overrides: Partial<GoalGenerationInput> = {}): GoalGenerationInput {
  return {
    lines: [
      { id: 1, definitionId: 11, targetGoal: 5, condition: 'higher' },
      { id: 2, definitionId: 12, targetGoal: 3, condition: 'lower' },
    ],
    participantUserIds: [1, 2],
    existingGoals: [],
    period: 'monthly',
    startDate: false,
    endDate: false,
    today: TODAY,
    remindUpdateDelay: 0,
    ...overrides,
  };
}

describe('planChallengeGoals (gamification_challenge.py:361-435)', () => {
  test('creates one goal per participant and line with the initial value', () => {
    const plan = planChallengeGoals(input());
    expect(plan.removeUserIds).toEqual([]);
    expect(plan.create).toEqual([
      {
        userId: 1,
        definitionId: 11,
        lineId: 1,
        targetGoal: 5,
        state: 'inprogress',
        startDate: '2021-06-01 00:00:00',
        endDate: '2021-06-30 00:00:00',
        current: 0,
      },
      {
        userId: 2,
        definitionId: 11,
        lineId: 1,
        targetGoal: 5,
        state: 'inprogress',
        startDate: '2021-06-01 00:00:00',
        endDate: '2021-06-30 00:00:00',
        current: 0,
      },
      {
        userId: 1,
        definitionId: 12,
        lineId: 2,
        targetGoal: 3,
        state: 'inprogress',
        startDate: '2021-06-01 00:00:00',
        endDate: '2021-06-30 00:00:00',
        current: 4,
      },
      {
        userId: 2,
        definitionId: 12,
        lineId: 2,
        targetGoal: 3,
        state: 'inprogress',
        startDate: '2021-06-01 00:00:00',
        endDate: '2021-06-30 00:00:00',
        current: 4,
      },
    ]);
  });

  test('skips existing period goals, removes non-participants and adds the reminder delay', () => {
    const plan = planChallengeGoals(
      input({
        existingGoals: [
          { id: 100, lineId: 1, userId: 1, startDate: '2021-06-01', endDate: '2021-06-30' },
          { id: 101, lineId: 1, userId: 3, startDate: '2021-06-01', endDate: '2021-06-30' },
          { id: 102, lineId: 2, userId: 2, startDate: '2021-05-01', endDate: '2021-05-31' },
        ],
        remindUpdateDelay: 2,
      }),
    );
    expect(plan.removeUserIds).toEqual([3]);
    expect(plan.create.map((values) => [values.lineId, values.userId])).toEqual([
      [1, 2],
      [2, 1],
      [2, 2],
    ]);
    expect(plan.create[0].remindUpdateDelay).toBe(2);
  });

  test('a once challenge without dates has no period clause nor date values', () => {
    const plan = planChallengeGoals(
      input({
        period: 'once',
        existingGoals: [{ id: 100, lineId: 1, userId: 1, startDate: '2000-01-01', endDate: false }],
      }),
    );
    expect(plan.removeUserIds).toEqual([]);
    expect(plan.create.map((values) => [values.lineId, values.userId])).toEqual([
      [1, 2],
      [2, 1],
      [2, 2],
    ]);
    expect('startDate' in plan.create[0]).toBe(false);
    expect('endDate' in plan.create[0]).toBe(false);
    expect('remindUpdateDelay' in plan.create[0]).toBe(false);
  });
});
