import { describe, expect, test } from 'bun:test';

import {
  checkKarmaMin,
  countUsersByRank,
  createRecomputeMinKarma,
  getNextRank,
  planRankRecompute,
  planRankRecomputeBulk,
  rankForKarma,
  rankWriteRecomputeRange,
  shouldNotifyRankChange,
  shouldRecomputeRankInBulk,
  sortRanks,
  type BulkRankRecomputePlan,
  type KarmaRank,
  type RankedUser,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/
// gamification_karma_rank.py and res_users.py; the user karma values mirror
// tests/test_karma_tracking.py TestComputeRankCommon.

const RANKS: KarmaRank[] = [
  { id: 1, karmaMin: 1 },
  { id: 2, karmaMin: 250 },
  { id: 3, karmaMin: 500 },
  { id: 4, karmaMin: 1000 },
];

function user(
  id: number,
  karma: number,
  rankId: number | false = false,
  nextRankId: number | false = false,
): RankedUser {
  return { id, karma, rankId, nextRankId };
}

/** Apply a plan to a copy of the users, for equivalence checks. */
function applyPlan(
  users: readonly RankedUser[],
  plan: {
    writes: readonly {
      userIds?: readonly number[];
      userId?: number;
      values: { rankId?: number | false; nextRankId?: number | false };
    }[];
  },
): Map<number, RankedUser> {
  const state = new Map(users.map((entry) => [entry.id, { ...entry }]));
  for (const write of plan.writes) {
    const ids = write.userIds ?? (write.userId === undefined ? [] : [write.userId]);
    for (const id of ids) {
      const entry = state.get(id);
      if (!entry) continue;
      state.set(id, {
        ...entry,
        rankId: write.values.rankId === undefined ? entry.rankId : write.values.rankId,
        nextRankId:
          write.values.nextRankId === undefined ? entry.nextRankId : write.values.nextRankId,
      });
    }
  }
  return state;
}

describe('sortRanks and rankForKarma (res_users.py:274-304)', () => {
  test('ranks sort by karma descending', () => {
    expect(sortRanks(RANKS).map((rank) => rank.id)).toEqual([4, 3, 2, 1]);
  });

  test('maps karma to the highest reached rank and the one above it', () => {
    expect(rankForKarma(0, RANKS)).toEqual({ rankId: false, nextRankId: 1 });
    expect(rankForKarma(-5, RANKS)).toEqual({ rankId: false, nextRankId: false });
    expect(rankForKarma(1, RANKS)).toEqual({ rankId: 1, nextRankId: 2 });
    expect(rankForKarma(25, RANKS)).toEqual({ rankId: 1, nextRankId: 2 });
    expect(rankForKarma(250, RANKS)).toEqual({ rankId: 2, nextRankId: 3 });
    expect(rankForKarma(505, RANKS)).toEqual({ rankId: 3, nextRankId: 4 });
    expect(rankForKarma(1015, RANKS)).toEqual({ rankId: 4, nextRankId: false });
  });
});

describe('rank thresholds (gamification_karma_rank.py:36-59)', () => {
  test('a required karma has to be above 0', () => {
    expect(checkKarmaMin(0)).toBe(false);
    expect(checkKarmaMin(-1)).toBe(false);
    expect(checkKarmaMin(1)).toBe(true);
  });

  test('create recomputes from the lowest positive minimum', () => {
    expect(createRecomputeMinKarma([])).toBe(false);
    expect(createRecomputeMinKarma([0])).toBe(false);
    expect(createRecomputeMinKarma([0, 250])).toBe(1);
    expect(createRecomputeMinKarma([-5])).toBe(1);
    expect(createRecomputeMinKarma([1, 250, 500, 1000])).toBe(1);
  });

  test('write recomputes a range only when the rank order is unchanged', () => {
    expect(rankWriteRecomputeRange([4, 3, 2, 1], [4, 3, 2, 1], [500], 300)).toEqual({
      minKarma: 300,
      maxKarma: 500,
    });
    expect(rankWriteRecomputeRange([4, 3, 2, 1], [4, 2, 3, 1], [500], 300)).toEqual({
      minKarma: 300,
      maxKarma: false,
    });
    expect(rankWriteRecomputeRange([4, 3, 2, 1], [4, 3, 2, 1], [0], 0)).toEqual({
      minKarma: 1,
      maxKarma: 0,
    });
  });

  test('a rank change notifies only for a positive minimum', () => {
    expect(shouldNotifyRankChange(1)).toBe(true);
    expect(shouldNotifyRankChange(0)).toBe(false);
  });

  test('counts users per rank, ignoring no rank', () => {
    expect([...countUsersByRank([1, 2, 2, false])]).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });
});

describe('shouldRecomputeRankInBulk (res_users.py:293)', () => {
  test('switches above three users per rank', () => {
    expect(shouldRecomputeRankInBulk(35, 4)).toBe(true);
    expect(shouldRecomputeRankInBulk(13, 4)).toBe(true);
    expect(shouldRecomputeRankInBulk(12, 4)).toBe(false);
    expect(shouldRecomputeRankInBulk(0, 4)).toBe(false);
  });
});

describe('getNextRank (res_users.py:365-376)', () => {
  test('uses the stored next rank first', () => {
    expect(getNextRank(1, 3, RANKS)).toEqual({ id: 3, karmaMin: 500 });
  });

  test('otherwise finds the first rank above the current minimum', () => {
    expect(getNextRank(1, false, RANKS)).toEqual({ id: 2, karmaMin: 250 });
    expect(getNextRank(2, false, RANKS)).toEqual({ id: 3, karmaMin: 500 });
  });

  test('the lowest rank is next without a rank, and nothing is next at the top', () => {
    expect(getNextRank(false, false, RANKS)).toEqual({ id: 1, karmaMin: 1 });
    expect(getNextRank(4, false, RANKS)).toBeNull();
    expect(getNextRank(false, false, [])).toBeNull();
  });
});

describe('planRankRecompute (res_users.py:274-304)', () => {
  test('writes the rank and next rank, notifies only a rank change', () => {
    const plan = planRankRecompute(
      [user(1, 0), user(2, 250), user(3, 250, 2, 3), user(4, -5)],
      RANKS,
    );
    expect(plan.writes).toEqual([
      { userId: 1, values: { nextRankId: 1 } },
      { userId: 2, values: { rankId: 2, nextRankId: 3 } },
      { userId: 3, values: { rankId: 2, nextRankId: 3 } },
    ]);
    expect(plan.notifyUserIds).toEqual([2]);
  });

  test('nothing is written below every minimum', () => {
    expect(planRankRecompute([user(9, -1, false, false)], RANKS)).toEqual({
      writes: [],
      notifyUserIds: [],
    });
  });
});

describe('planRankRecomputeBulk (res_users.py:306-362)', () => {
  // The Odoo test users: karma -5, 25, 55, ... 1015.
  const users = Array.from({ length: 35 }, (_, index) => user(index + 1, -5 + index * 30));

  function finalState(plan: BulkRankRecomputePlan): Map<number, RankedUser> {
    return applyPlan(users, {
      writes: plan.writes.map((write) => ({ userIds: write.userIds, values: write.values })),
    });
  }

  test('matches the per-user mapping below the top rank', () => {
    const bulkState = finalState(planRankRecomputeBulk(users, RANKS));
    for (const entry of users.filter((candidate) => candidate.karma < 1000)) {
      const expected = rankForKarma(entry.karma, RANKS);
      expect(bulkState.get(entry.id)?.rankId).toBe(expected.rankId);
      expect(bulkState.get(entry.id)?.nextRankId).toBe(expected.nextRankId);
    }
  });

  test('a fresh user above the top rank is left untouched (Odoo bulk quirk)', () => {
    // At the top rank the search requires a next rank, so the user falls into
    // the "nothing to do" domain and is never ranked. The per-user loop ranks it.
    expect(planRankRecomputeBulk([user(1, 1015)], RANKS).writes).toEqual([]);
    expect(planRankRecompute([user(1, 1015)], RANKS).writes).toEqual([
      { userId: 1, values: { rankId: 4, nextRankId: false } },
    ]);
  });

  test('groups the writes by rank', () => {
    const plan = planRankRecomputeBulk([user(1, 1015), user(2, 505), user(3, 260)], RANKS);
    expect(plan.writes).toEqual([
      { userIds: [2], values: { rankId: 3, nextRankId: 4 } },
      { userIds: [3], values: { rankId: 2, nextRankId: 3 } },
    ]);
  });

  test('low karma gets no rank and the first rank as next', () => {
    const plan = planRankRecomputeBulk([user(1, 0, false, false)], RANKS);
    expect(plan.writes).toEqual([{ userIds: [1], values: { rankId: false, nextRankId: 1 } }]);
  });
});
