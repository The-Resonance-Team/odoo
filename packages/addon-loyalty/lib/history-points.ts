// Pure ports of the loyalty.history point arithmetic of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_history.py (pinned
// 67611077d3ee):
//   FIFO_ORDER                :11
//   _get_points_by_card       :124-136
//   _get_points_data          :137-163
//   _get_points_left_per_award:164-190
//   _draw_points_from_awards  :191-213
// The SQL read groups and the ORM searches are replaced by plain rows; the
// caller runs the resulting domain or writes the resulting values.

import { floatCompare } from '@odoo/pkg-currency/float-round';

/** One loyalty.history row, as the point arithmetic reads it. */
export interface LoyaltyHistoryLine {
  readonly id: bigint;
  readonly cardId: bigint;
  readonly issued: number;
  readonly used: number;
  /** ISO date, null when the points never expire. */
  readonly expirationDate?: string | null;
  readonly linkedLoyaltyHistoryId?: bigint | null;
  /** ISO datetime, used by the FIFO order. */
  readonly pointsChangedDate?: string;
  readonly description?: string;
  readonly orderModel?: string | null;
  readonly orderId?: bigint | null;
}

/**
 * FIFO_ORDER (loyalty_history.py:11), `expiration_date ASC NULLS LAST,
 * points_changed_date ASC, id ASC`: compare ISO dates and datetimes as
 * strings, null expirations last.
 */
export function compareFifo(a: LoyaltyHistoryLine, b: LoyaltyHistoryLine): number {
  const aExp = a.expirationDate ?? null;
  const bExp = b.expirationDate ?? null;
  if (aExp !== bExp) {
    if (aExp === null) return 1;
    if (bExp === null) return -1;
    return aExp < bExp ? -1 : 1;
  }
  const aDate = a.pointsChangedDate ?? '';
  const bDate = b.pointsChangedDate ?? '';
  if (aDate !== bDate) {
    return aDate < bDate ? -1 : 1;
  }
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** Rows in FIFO_ORDER. */
export function sortFifo(lines: readonly LoyaltyHistoryLine[]): LoyaltyHistoryLine[] {
  return [...lines].sort(compareFifo);
}

export interface PointsData {
  readonly cardId: bigint;
  readonly issued: number;
  readonly used: number;
}

/**
 * _get_points_data (loyalty_history.py:137-163): sum issued and used per card
 * over the rows that still count. A row counts when its own expiration date is
 * not past, and when the award it draws from has no past expiration date
 * either (a missing linked row joins as NULL, hence counts). An empty card
 * filter means all cards, as in Odoo's `if cards`.
 */
export function getPointsData(
  lines: readonly LoyaltyHistoryLine[],
  options: { readonly cards?: readonly bigint[]; readonly today: string },
): PointsData[] {
  const expirationById = new Map<bigint, string | null | undefined>();
  for (const line of lines) {
    expirationById.set(line.id, line.expirationDate);
  }
  const cardFilter = options.cards && options.cards.length > 0 ? new Set(options.cards) : null;
  const grouped = new Map<bigint, { issued: number; used: number }>();
  for (const line of lines) {
    if (cardFilter && !cardFilter.has(line.cardId)) {
      continue;
    }
    const ownExpiration = line.expirationDate ?? null;
    if (ownExpiration !== null && ownExpiration < options.today) {
      continue;
    }
    const linkedId = line.linkedLoyaltyHistoryId ?? null;
    if (linkedId !== null) {
      const linkedExpiration = expirationById.get(linkedId) ?? null;
      if (linkedExpiration !== null && linkedExpiration < options.today) {
        continue;
      }
    }
    const sums = grouped.get(line.cardId) ?? { issued: 0, used: 0 };
    sums.issued += line.issued;
    sums.used += line.used;
    grouped.set(line.cardId, sums);
  }
  return [...grouped].map(([cardId, sums]) => ({ cardId, issued: sums.issued, used: sums.used }));
}

/**
 * _get_points_by_card (loyalty_history.py:124-136): the balance of each given
 * card, in the cards' order, zero when it has no history.
 */
export function getPointsByCard(
  cards: readonly bigint[],
  lines: readonly LoyaltyHistoryLine[],
  today: string,
): Map<bigint, number> {
  const sums = new Map<bigint, number>();
  for (const data of getPointsData(lines, { cards, today })) {
    sums.set(data.cardId, data.issued - data.used);
  }
  return new Map(cards.map((cardId) => [cardId, sums.get(cardId) ?? 0]));
}

export interface PointsLeftPerAward {
  readonly awards: readonly LoyaltyHistoryLine[];
  /** Remaining drawable points, per award id. */
  readonly pointsLeft: Map<bigint, number>;
}

/**
 * _get_points_left_per_award (loyalty_history.py:164-190): the unexpired
 * award rows of the cards, oldest first, and what is left on each after the
 * consumption lines linked to them.
 */
export function getPointsLeftPerAward(
  lines: readonly LoyaltyHistoryLine[],
  cards: readonly bigint[],
  today: string,
): PointsLeftPerAward {
  const cardSet = new Set(cards);
  const awards = sortFifo(
    lines.filter(
      (line) =>
        cardSet.has(line.cardId) &&
        line.issued > 0 &&
        (line.expirationDate == null || line.expirationDate >= today),
    ),
  );
  const awardIds = new Set(awards.map((award) => award.id));
  const drawnPerAward = new Map<bigint, number>();
  for (const line of lines) {
    const linkedId = line.linkedLoyaltyHistoryId ?? null;
    if (linkedId !== null && awardIds.has(linkedId)) {
      drawnPerAward.set(linkedId, (drawnPerAward.get(linkedId) ?? 0) + line.used);
    }
  }
  const pointsLeft = new Map<bigint, number>();
  for (const award of awards) {
    pointsLeft.set(award.id, award.issued - (drawnPerAward.get(award.id) ?? 0));
  }
  return { awards, pointsLeft };
}

export interface DrawnPoints {
  readonly createVals: readonly Record<string, unknown>[];
  /** Points no award covered. */
  readonly points: number;
  readonly pointsLeft: Map<bigint, number>;
}

/**
 * _draw_points_from_awards (loyalty_history.py:191-213): consume `points`
 * from the awards, oldest first, skipping exhausted ones, and return one
 * consuming line per award drawn. `pointsLeft` is not mutated: the returned
 * map is the updated copy.
 */
export function drawPointsFromAwards(
  awards: readonly LoyaltyHistoryLine[],
  pointsLeft: ReadonlyMap<bigint, number>,
  points: number,
  values: Readonly<Record<string, unknown>>,
): DrawnPoints {
  const remaining = new Map(pointsLeft);
  const createVals: Record<string, unknown>[] = [];
  let toDraw = points;
  for (const award of awards) {
    if (floatCompare(toDraw, 0, { precisionDigits: 2 }) <= 0) {
      break;
    }
    const left = remaining.get(award.id) ?? 0;
    if (floatCompare(left, 0, { precisionDigits: 2 }) <= 0) {
      continue;
    }
    const drawn = Math.min(left, toDraw);
    createVals.push({ ...values, used: drawn, linked_loyalty_history_id: award.id });
    remaining.set(award.id, left - drawn);
    toDraw -= drawn;
  }
  return { createVals, points: toDraw, pointsLeft: remaining };
}
