// Pure ports of the loyalty.history line planning of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_history.py (pinned
// 67611077d3ee):
//   create                    :71-104 (expiration date of new awards)
//   _settle_outstanding_debt  :214-272
//   _get_history_lines_values :273-313
//   the two SQL constraints   :60-68
// The ORM create/unlink, the mail triggers and the context flags stay in the
// caller: these functions return the values to create and the ids to settle.

import { floatCompare } from '@odoo/pkg-currency/float-round';

import type { LoyaltyHistoryLine } from './history-points';
import { drawPointsFromAwards, getPointsLeftPerAward, sortFifo } from './history-points';

export interface HistoryLineValues {
  readonly [key: string]: unknown;
  readonly card_id: bigint;
  readonly issued: number;
  readonly used: number;
  readonly linked_loyalty_history_id?: bigint;
}

export interface HistoryMovementInput {
  readonly card: { readonly id: bigint; readonly programType: string };
  /** Base values (description, order_model, order_id, ...). */
  readonly values: Readonly<Record<string, unknown>>;
  /** Points to award (positive) or to consume (negative). */
  readonly points: number;
  readonly lines: readonly LoyaltyHistoryLine[];
  readonly today: string;
}

/**
 * _get_history_lines_values (loyalty_history.py:273-313): the lines for one
 * point movement. A positive movement is a single award line. A negative one
 * consumes from the card's unexpired awards, oldest first, one line per award,
 * and whatever no award covers stays as an unlinked debt line. Only loyalty
 * programs draw from awards; other program types get one consumption line.
 * Callers that both award and consume must create the awards first.
 */
export function getHistoryLinesValues(input: HistoryMovementInput): HistoryLineValues[] {
  if (!input.points) {
    return [];
  }
  const baseValues: Record<string, unknown> = { ...input.values, card_id: input.card.id };
  if (input.points > 0) {
    return [{ ...baseValues, issued: input.points, used: 0 } as HistoryLineValues];
  }
  let points = -input.points;
  baseValues.issued = 0;
  if (input.card.programType !== 'loyalty') {
    return [{ ...baseValues, used: points } as HistoryLineValues];
  }
  const { awards, pointsLeft } = getPointsLeftPerAward(input.lines, [input.card.id], input.today);
  const drawn = drawPointsFromAwards(awards, pointsLeft, points, baseValues);
  const createVals: HistoryLineValues[] = drawn.createVals.map(
    (values) => values as HistoryLineValues,
  );
  points = drawn.points;
  if (floatCompare(points, 0, { precisionDigits: 2 }) > 0) {
    createVals.push({ ...baseValues, used: points } as HistoryLineValues);
  }
  return createVals;
}

export interface SettleDebtInput {
  readonly cards: readonly { readonly id: bigint; readonly programType: string }[];
  readonly lines: readonly LoyaltyHistoryLine[];
  readonly today: string;
  /** The `loyalty_settling_debt` context flag of the caller. */
  readonly isSettling: boolean;
}

export interface SettleDebtPlan {
  readonly createVals: readonly HistoryLineValues[];
  readonly settledDebtIds: readonly bigint[];
}

/**
 * _settle_outstanding_debt (loyalty_history.py:214-272): debts are
 * consumption lines whose award was deleted. For the loyalty-program cards,
 * each debt is redrawn from the awards now available, split into one
 * consumption per award, and its uncovered remainder stays as a smaller debt.
 * The plan replaces the settled debt lines. Runs only outside a settlement
 * (the context guard), and the caller performs the create and unlink.
 */
export function planSettleOutstandingDebt(input: SettleDebtInput): SettleDebtPlan | null {
  if (input.isSettling) {
    return null;
  }
  const cardIds = new Set(
    input.cards.filter((card) => card.programType === 'loyalty').map((card) => card.id),
  );
  const debts = sortFifo(
    input.lines.filter(
      (line) =>
        cardIds.has(line.cardId) && line.used > 0 && (line.linkedLoyaltyHistoryId ?? null) === null,
    ),
  );
  if (debts.length === 0) {
    return null;
  }
  const debtCards: bigint[] = [];
  for (const debt of debts) {
    if (!debtCards.includes(debt.cardId)) {
      debtCards.push(debt.cardId);
    }
  }
  const { awards, pointsLeft } = getPointsLeftPerAward(input.lines, debtCards, input.today);
  const awardsPerCard = new Map<bigint, LoyaltyHistoryLine[]>();
  for (const award of awards) {
    const list = awardsPerCard.get(award.cardId) ?? [];
    list.push(award);
    awardsPerCard.set(award.cardId, list);
  }
  const createVals: HistoryLineValues[] = [];
  const settledDebtIds: bigint[] = [];
  let left = pointsLeft;
  for (const debt of debts) {
    const baseValues: Record<string, unknown> = {
      card_id: debt.cardId,
      description: debt.description,
      order_model: debt.orderModel,
      order_id: debt.orderId,
      points_changed_date: debt.pointsChangedDate,
      issued: 0,
    };
    const drawn = drawPointsFromAwards(
      awardsPerCard.get(debt.cardId) ?? [],
      left,
      debt.used,
      baseValues,
    );
    left = drawn.pointsLeft;
    if (drawn.createVals.length === 0) {
      continue;
    }
    createVals.push(...drawn.createVals.map((values) => values as HistoryLineValues));
    if (floatCompare(drawn.points, 0, { precisionDigits: 2 }) > 0) {
      createVals.push({ ...baseValues, used: drawn.points } as HistoryLineValues);
    }
    settledDebtIds.push(debt.id);
  }
  if (createVals.length === 0) {
    return null;
  }
  return { createVals, settledDebtIds };
}

export interface HistoryExpirationInput {
  readonly issued: number;
  readonly hasLinkedHistory: boolean;
  /** `'expiration_date' in vals`, even when its value is null. */
  readonly hasExpirationDateKey: boolean;
  readonly cardProgramType: string;
  readonly programExpireAfter: number | false | null;
  readonly today: string;
}

/**
 * create (loyalty_history.py:71-81): an award with no linked line and no given
 * expiration date gets one on loyalty cards whose program expires points,
 * today plus expire_after days.
 */
export function computeHistoryExpirationDate(input: HistoryExpirationInput): string | null {
  if (
    input.issued <= 0 ||
    input.hasLinkedHistory ||
    input.hasExpirationDateKey ||
    input.cardProgramType !== 'loyalty' ||
    !input.programExpireAfter
  ) {
    return null;
  }
  const date = new Date(`${input.today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + input.programExpireAfter);
  return date.toISOString().slice(0, 10);
}

/** The two SQL constraints of loyalty.history (loyalty_history.py:60-68). */
export function validateHistoryLine(input: {
  readonly issued: number;
  readonly used: number;
}): string[] {
  const errors: string[] = [];
  if (!(input.issued === 0 || input.used === 0)) {
    errors.push('A history line either awards or consumes points, never both.');
  }
  if (!(input.issued >= 0 && input.used >= 0)) {
    errors.push('A history line cannot award or consume a negative amount of points.');
  }
  return errors;
}
