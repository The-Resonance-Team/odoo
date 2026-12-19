import { describe, expect, test } from 'bun:test';

import {
  MAX_VISIBILITY_RANKING,
  computeTopNUsers,
  serializeChallengeLines,
  sortRankingGoals,
  type ChallengeGoal,
  type ChallengeLine,
  type SerializedRankingLine,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_challenge.py
// (_get_topN_users :747-802, _get_serialized_challenge_lines :437-582).

const TODAY = '2021-06-15';

const LINE: ChallengeLine = {
  id: 1,
  targetGoal: 10,
  definition: {
    name: 'Timezone',
    description: 'Set your timezone',
    condition: 'higher',
    computationMode: 'count',
    monetary: false,
    suffix: false,
    displayMode: 'progress',
    hasAction: false,
  },
};

function goal(
  overrides: Partial<ChallengeGoal> & Pick<ChallengeGoal, 'id' | 'userId'>,
): ChallengeGoal {
  return {
    lineId: 1,
    userName: `User ${overrides.userId}`,
    state: 'inprogress',
    current: 0,
    completeness: 0,
    startDate: '2021-06-01',
    endDate: '2021-06-30',
    definitionCondition: 'higher',
    ...overrides,
  };
}

describe('computeTopNUsers (gamification_challenge.py:747-802)', () => {
  const challengers = [
    {
      userId: 1,
      goals: [
        { state: 'reached' as const, condition: 'higher' as const, current: 50, targetGoal: 100 },
        { state: 'reached' as const, condition: 'lower' as const, current: 1, targetGoal: 1 },
      ],
    },
    {
      userId: 2,
      goals: [
        { state: 'reached' as const, condition: 'higher' as const, current: 100, targetGoal: 100 },
        { state: 'reached' as const, condition: 'lower' as const, current: 0, targetGoal: 1 },
      ],
    },
    {
      userId: 3,
      goals: [
        {
          state: 'inprogress' as const,
          condition: 'higher' as const,
          current: 150,
          targetGoal: 100,
        },
        { state: 'reached' as const, condition: 'lower' as const, current: 5, targetGoal: 1 },
      ],
    },
  ];

  test('every goal reached sorts first, then total completeness', () => {
    expect(computeTopNUsers(challengers, 3, true)).toEqual([2, 1, 3]);
  });

  test('without reward failure only the successful prefix is kept', () => {
    expect(computeTopNUsers(challengers, 3, false)).toEqual([2, 1, false]);
  });

  test('pads with false to exactly n', () => {
    expect(computeTopNUsers(challengers, 1, true)).toEqual([2]);
    expect(computeTopNUsers(challengers, 5, true)).toEqual([2, 1, 3, false, false]);
    expect(computeTopNUsers(challengers, 0, true)).toEqual([]);
  });

  test('a higher goal with a zero target contributes nothing', () => {
    expect(
      computeTopNUsers(
        [
          {
            userId: 1,
            goals: [{ state: 'reached', condition: 'higher', current: 5, targetGoal: 0 }],
          },
        ],
        1,
        true,
      ),
    ).toEqual([1]);
  });

  test('the constant is the ranking display size', () => {
    expect(MAX_VISIBILITY_RANKING).toBe(3);
  });
});

describe('sortRankingGoals (gamification_challenge.py:520-524)', () => {
  const goals = [
    goal({ id: 1, userId: 10, completeness: 50, current: 10 }),
    goal({ id: 2, userId: 11, completeness: 100, current: 5 }),
    goal({ id: 3, userId: 12, completeness: 50, current: 20 }),
  ];

  test('higher goals sort by completeness then current descending', () => {
    expect(sortRankingGoals(goals).map((entry) => entry.id)).toEqual([2, 3, 1]);
  });

  test('lower goals sort by completeness then current ascending', () => {
    const lower = goals.map((entry) => ({ ...entry, definitionCondition: 'lower' as const }));
    expect(sortRankingGoals(lower).map((entry) => entry.id)).toEqual([2, 1, 3]);
  });
});

describe('serializeChallengeLines personal mode (gamification_challenge.py:437-582)', () => {
  test('keeps a reached goal with its progress', () => {
    const lines = serializeChallengeLines(
      [LINE],
      [goal({ id: 5, userId: 1, state: 'reached', current: 10, completeness: 100 })],
      { today: TODAY, period: 'monthly', visibilityMode: 'personal', userId: 1 },
    );
    expect(lines).toEqual([
      {
        visibilityMode: 'personal',
        id: 5,
        name: 'Timezone',
        description: 'Set your timezone',
        condition: 'higher',
        computationMode: 'count',
        monetary: false,
        suffix: false,
        action: false,
        displayMode: 'progress',
        target: 10,
        current: 10,
        completeness: 100,
        state: 'reached',
      },
    ]);
  });

  test('a single unreached goal empties the whole result', () => {
    expect(
      serializeChallengeLines([LINE], [goal({ id: 5, userId: 1 })], {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'personal',
        userId: 1,
      }),
    ).toEqual([]);
  });

  test('a line without a goal for the user is skipped', () => {
    expect(
      serializeChallengeLines([LINE], [goal({ id: 5, userId: 2, state: 'reached' })], {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'personal',
        userId: 1,
      }),
    ).toEqual([]);
  });

  test('requires a user', () => {
    expect(() =>
      serializeChallengeLines([LINE], [], {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'personal',
      }),
    ).toThrow();
  });

  test('filters goals by the period dates and the draft state', () => {
    const outOfPeriod = goal({ id: 5, userId: 1, state: 'reached', startDate: '2021-06-02' });
    const draft = goal({ id: 6, userId: 1, state: 'draft' });
    expect(
      serializeChallengeLines([LINE], [outOfPeriod, draft], {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'personal',
        userId: 1,
      }),
    ).toEqual([]);
    expect(
      serializeChallengeLines([LINE], [outOfPeriod], {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'personal',
        userId: 1,
        restrictGoalIds: [5],
      })[0],
    ).toMatchObject({ id: 5 });
  });
});

describe('serializeChallengeLines ranking mode (gamification_challenge.py:437-582)', () => {
  const goals = [
    goal({ id: 2, userId: 10, completeness: 50, current: 10 }),
    goal({ id: 1, userId: 11, completeness: 100, current: 5 }),
    goal({ id: 3, userId: 12, completeness: 50, current: 20 }),
  ];

  function ranking(lines: ReturnType<typeof serializeChallengeLines>): SerializedRankingLine[] {
    return lines.filter((line): line is SerializedRankingLine => line.visibilityMode === 'ranking');
  }

  test('orders by id then sorts, ranks, and keeps the own goal', () => {
    const [line] = ranking(
      serializeChallengeLines([LINE], goals, {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'ranking',
        userId: 10,
      }),
    );
    expect(line.ownGoalId).toBe(2);
    expect(line.goals.map((entry) => [entry.id, entry.rank])).toEqual([
      [1, 0],
      [3, 1],
      [2, 2],
    ]);
  });

  test('restrict top drops ranks strictly above the limit but keeps the own goal', () => {
    // A falsy restrict_top disables the filter; ranks 0 and 1 survive a limit of 1.
    const [withoutOwn] = ranking(
      serializeChallengeLines([LINE], goals, {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'ranking',
        restrictTop: 1,
      }),
    );
    expect(withoutOwn.goals.map((entry) => entry.id)).toEqual([1, 3]);
    const [withOwn] = ranking(
      serializeChallengeLines([LINE], goals, {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'ranking',
        userId: 10,
        restrictTop: 1,
      }),
    );
    expect(withOwn.goals.map((entry) => entry.id)).toEqual([1, 3, 2]);
  });

  test('pads the board to three entries with mock goals', () => {
    const [line] = ranking(
      serializeChallengeLines([LINE], goals.slice(0, 2), {
        today: TODAY,
        period: 'monthly',
        visibilityMode: 'ranking',
      }),
    );
    expect(line.goals).toHaveLength(3);
    expect(line.goals[2]).toEqual({
      id: false,
      userId: false,
      name: '',
      rank: 2,
      current: 0,
      completeness: 0,
      state: false,
    });
  });

  test('a line without goals is skipped', () => {
    expect(
      ranking(
        serializeChallengeLines([LINE], [], {
          today: TODAY,
          period: 'monthly',
          visibilityMode: 'ranking',
        }),
      ),
    ).toEqual([]);
  });
});
