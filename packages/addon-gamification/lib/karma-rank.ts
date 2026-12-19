// Pure ports of the karma rank assignment of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/
//   gamification_karma_rank.py
//     _compute_rank_users_count :29-33
//     create                    :36-42
//     write                     :44-59
//   res_users.py
//     _rank_changed             :260-272
//     _recompute_rank           :274-304
//     _recompute_rank_bulk      :306-362
//     _get_next_rank            :365-376
//
// Searches become in-memory filters over the supplied records. Odoo's
// `(field, '!=', value)` is the negation of `=`, so it also matches NULL:
// here a many2one is its id or `false` for NULL.

export interface KarmaRank {
  readonly id: number;
  readonly karmaMin: number;
}

export interface RankedUser {
  readonly id: number;
  readonly karma: number;
  readonly rankId: number | false;
  readonly nextRankId: number | false;
}

export interface RankValues {
  readonly rankId?: number | false;
  readonly nextRankId?: number | false;
}

export interface RankWrite {
  readonly userId: number;
  readonly values: RankValues;
}

export interface RankRecomputePlan {
  readonly writes: readonly RankWrite[];
  readonly notifyUserIds: readonly number[];
}

export interface BulkRankWrite {
  readonly userIds: readonly number[];
  readonly values: RankValues;
}

export interface BulkRankRecomputePlan {
  readonly writes: readonly BulkRankWrite[];
  readonly notifyUserIds: readonly number[];
}

/** Ranks in `search([], order="karma_min DESC")` order; ties keep input order. */
export function sortRanks(ranks: readonly KarmaRank[]): KarmaRank[] {
  return [...ranks].sort((left, right) => right.karmaMin - left.karmaMin);
}

/** The karma-to-rank mapping the rank fields represent. */
export function rankForKarma(
  karma: number,
  ranks: readonly KarmaRank[],
): { rankId: number | false; nextRankId: number | false } {
  const sorted = sortRanks(ranks);
  if (karma === 0 && sorted.length > 0) {
    return { rankId: false, nextRankId: sorted[sorted.length - 1].id };
  }
  for (let index = 0; index < sorted.length; index += 1) {
    if (karma >= sorted[index].karmaMin) {
      return { rankId: sorted[index].id, nextRankId: index > 0 ? sorted[index - 1].id : false };
    }
  }
  return { rankId: false, nextRankId: false };
}

/** `_karma_min_check`: the required karma has to be above 0. */
export function checkKarmaMin(karmaMin: number): boolean {
  return karmaMin > 0;
}

/**
 * The create hook (gamification_karma_rank.py:36-42): the lowest karma that
 * needs its users recomputed, or false when no rank has a positive minimum.
 * Odoo searches `karma >= max(min(karma_min), 1)`.
 */
export function createRecomputeMinKarma(karmaMins: readonly number[]): number | false {
  // `any(mapped) > 0` is true for any non-zero value, negative included.
  if (karmaMins.length === 0 || !karmaMins.some((karmaMin) => karmaMin !== 0)) {
    return false;
  }
  return Math.max(Math.min(...karmaMins), 1);
}

export interface RankWriteRecomputeRange {
  readonly minKarma: number;
  /** false when the rank order changed and only a lower bound applies. */
  readonly maxKarma: number | false;
}

/**
 * The write hook (gamification_karma_rank.py:44-59): when a karma minimum
 * changed, the users to recompute are those above the lower of the old and
 * new minimum, and also below the higher one when the rank order did not
 * change. `previousRankIds` and `afterRankIds` are the rank ids ordered by
 * karma_min descending before and after the write.
 */
export function rankWriteRecomputeRange(
  previousRankIds: readonly number[],
  afterRankIds: readonly number[],
  oldKarmaMins: readonly number[],
  newKarmaMin: number,
): RankWriteRecomputeRange {
  const low = Math.min(newKarmaMin, ...oldKarmaMins);
  const high = Math.max(newKarmaMin, ...oldKarmaMins);
  const orderChanged =
    previousRankIds.length !== afterRankIds.length ||
    previousRankIds.some((id, index) => id !== afterRankIds[index]);
  return { minKarma: Math.max(low, 1), maxKarma: orderChanged ? false : high };
}

/** `_rank_changed` (res_users.py:260-272): a mail is sent for a positive rank. */
export function shouldNotifyRankChange(karmaMin: number): boolean {
  return karmaMin > 0;
}

/**
 * _recompute_rank (res_users.py:274-304) for one batch: Odoo switches to the
 * bulk plan when there are more than three times as many users as ranks.
 */
export function shouldRecomputeRankInBulk(userCount: number, rankCount: number): boolean {
  return userCount > rankCount * 3;
}

/**
 * The per-user loop of _recompute_rank (:274-304). A user with 0 karma only
 * gets the lowest rank as next rank; otherwise the highest rank whose minimum
 * is reached is assigned, with the rank above it as next rank. Users below
 * every minimum are left untouched. The mail send is the notify list.
 */
export function planRankRecompute(
  users: readonly RankedUser[],
  ranks: readonly KarmaRank[],
): RankRecomputePlan {
  const sorted = sortRanks(ranks);
  const writes: RankWrite[] = [];
  const notifyUserIds: number[] = [];
  for (const user of users) {
    const oldRankId = user.rankId;
    let rankId = user.rankId;
    if (user.karma === 0 && sorted.length > 0) {
      writes.push({ userId: user.id, values: { nextRankId: sorted[sorted.length - 1].id } });
    } else {
      for (let index = 0; index < sorted.length; index += 1) {
        if (user.karma >= sorted[index].karmaMin) {
          rankId = sorted[index].id;
          writes.push({
            userId: user.id,
            values: { rankId, nextRankId: index > 0 ? sorted[index - 1].id : false },
          });
          break;
        }
      }
    }
    if (oldRankId !== rankId) {
      notifyUserIds.push(user.id);
    }
  }
  return { writes, notifyUserIds };
}

/**
 * _recompute_rank_bulk (res_users.py:306-362): the same final ranks computed
 * rank by rank. The search domains are evaluated against the supplied users;
 * the writes are grouped by rank. Ties and NULL matching follow the note at
 * the top of the file.
 */
export function planRankRecomputeBulk(
  users: readonly RankedUser[],
  ranks: readonly KarmaRank[],
): BulkRankRecomputePlan {
  const sorted = sortRanks(ranks);
  const todo = new Set(users.map((user) => user.id));
  const writes: BulkRankWrite[] = [];
  const notifyUserIds: number[] = [];
  let nextRankId: number | false = false;
  for (const rank of sorted) {
    const rankId = rank.id;
    const matched = users.filter(
      (user) =>
        todo.has(user.id) &&
        user.karma >= rank.karmaMin &&
        (user.rankId === false || user.rankId !== rankId) &&
        (user.nextRankId === (nextRankId === false ? -1 : false) || user.nextRankId !== nextRankId),
    );
    if (matched.length > 0) {
      const toNotify = matched.filter((user) => user.rankId === false || user.rankId !== rankId);
      writes.push({ userIds: matched.map((user) => user.id), values: { rankId, nextRankId } });
      notifyUserIds.push(...toNotify.map((user) => user.id));
      for (const user of matched) todo.delete(user.id);
    }
    const nothingToDo = users.filter(
      (user) =>
        todo.has(user.id) &&
        user.karma >= rank.karmaMin &&
        (user.rankId === rankId || user.nextRankId === nextRankId),
    );
    for (const user of nothingToDo) todo.delete(user.id);
    nextRankId = rankId;
  }
  if (sorted.length > 0) {
    const lowerRank = sorted[sorted.length - 1];
    const matched = users.filter(
      (user) =>
        todo.has(user.id) &&
        user.karma >= 0 &&
        user.karma < lowerRank.karmaMin &&
        (user.rankId !== false || user.nextRankId !== lowerRank.id),
    );
    if (matched.length > 0) {
      writes.push({
        userIds: matched.map((user) => user.id),
        values: { rankId: false, nextRankId: lowerRank.id },
      });
    }
  }
  return { writes, notifyUserIds };
}

/**
 * _get_next_rank (res_users.py:365-376): the stored next rank, else the first
 * rank above the current one by karma minimum (the lowest rank for a user
 * without a rank).
 */
export function getNextRank(
  rankId: number | false,
  nextRankId: number | false,
  ranks: readonly KarmaRank[],
): KarmaRank | null {
  if (nextRankId) {
    return ranks.find((rank) => rank.id === nextRankId) ?? null;
  }
  const current = rankId ? ranks.find((rank) => rank.id === rankId) : undefined;
  const minimum = current ? current.karmaMin : -Infinity;
  return (
    [...ranks]
      .filter((rank) => rank.karmaMin > minimum)
      .sort((left, right) => left.karmaMin - right.karmaMin)[0] ?? null
  );
}

/** _compute_rank_users_count (gamification_karma_rank.py:29-33). */
export function countUsersByRank(userRankIds: readonly (number | false)[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const rankId of userRankIds) {
    if (rankId === false) continue;
    counts.set(rankId, (counts.get(rankId) ?? 0) + 1);
  }
  return counts;
}
