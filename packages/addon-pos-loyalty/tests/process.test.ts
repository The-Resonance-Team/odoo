import { describe, expect, test } from 'bun:test';

import {
  computeTopupPoints,
  getGiftCardReportByCard,
  getNewCardsToCommunicate,
  getNewCouponCardIds,
  getRewardProgramIds,
  groupHistoryMovements,
  isTopupLineForPrograms,
  planCardsToCredit,
  shouldProcessProgram,
  shouldSkipProgramForUsage,
} from '../index';

// Odoo 20 source: addons/pos_loyalty/models/pos_order.py. Expected values are
// transcribed from tests/test_pos_loyalty_points.py, tests/test_loyalty_history.py,
// tests/test_gift_card_communication.py and the source.

describe('top-up selection (pos_order.py:120-158)', () => {
  const line = {
    isRewardLine: false,
    isTipLine: false,
    programId: 10n,
    refundedCardProgramId: null,
  };
  test('a non-reward, non-tip line of one of the programs is a top-up', () => {
    expect(isTopupLineForPrograms(line, [10n])).toBe(true);
    expect(isTopupLineForPrograms(line, [11n])).toBe(false);
    expect(isTopupLineForPrograms({ ...line, isRewardLine: true }, [10n])).toBe(false);
    expect(isTopupLineForPrograms({ ...line, isTipLine: true }, [10n])).toBe(false);
    expect(
      isTopupLineForPrograms({ ...line, programId: null, refundedCardProgramId: 10n }, [10n]),
    ).toBe(true);
  });

  test('a refund of a top-up prorates the origin points by quantity', () => {
    expect(
      computeTopupPoints({
        isRefund: true,
        lineQty: -1,
        originLine: { qty: 2 },
        originLinePoints: 100,
        lineProgramPoints: 0,
        card: { programType: 'loyalty', sourcePosOrderId: null, points: 0 },
      }),
    ).toEqual({ pointsIssued: -50, setSourceOrder: false });
  });

  test('a zero origin quantity or zero origin points issues nothing', () => {
    expect(
      computeTopupPoints({
        isRefund: true,
        lineQty: -1,
        originLine: { qty: 0 },
        originLinePoints: 100,
        lineProgramPoints: 9,
        card: { programType: 'loyalty', sourcePosOrderId: null, points: 0 },
      }).pointsIssued,
    ).toBe(0);
    expect(
      computeTopupPoints({
        isRefund: true,
        lineQty: -1,
        originLine: { qty: 2 },
        originLinePoints: 0,
        lineProgramPoints: 9,
        card: { programType: 'loyalty', sourcePosOrderId: null, points: 0 },
      }).pointsIssued,
    ).toBe(0);
  });

  test('a sold gift card records its source order and awards nothing when it already holds points', () => {
    expect(
      computeTopupPoints({
        isRefund: false,
        lineQty: 1,
        originLine: null,
        originLinePoints: 0,
        lineProgramPoints: 50,
        card: { programType: 'gift_card', sourcePosOrderId: null, points: 0 },
      }),
    ).toEqual({ pointsIssued: 50, setSourceOrder: true });
    expect(
      computeTopupPoints({
        isRefund: false,
        lineQty: 1,
        originLine: null,
        originLinePoints: 0,
        lineProgramPoints: 50,
        card: { programType: 'gift_card', sourcePosOrderId: null, points: 100 },
      }),
    ).toEqual({ pointsIssued: 0, setSourceOrder: true });
    expect(
      computeTopupPoints({
        isRefund: false,
        lineQty: 1,
        originLine: null,
        originLinePoints: 0,
        lineProgramPoints: 50,
        card: { programType: 'gift_card', sourcePosOrderId: 9n, points: 0 },
      }),
    ).toEqual({ pointsIssued: 50, setSourceOrder: false });
  });
});

describe('usage and processing guards (pos_order.py:163-187)', () => {
  test('the order reaching the cap is still credited, later ones are skipped', () => {
    expect(
      shouldSkipProgramForUsage({
        limitUsage: false,
        totalOrderCount: 99,
        maxUsage: 1,
        hasRewardLines: false,
      }),
    ).toBe(false);
    expect(
      shouldSkipProgramForUsage({
        limitUsage: true,
        totalOrderCount: 5,
        maxUsage: 5,
        hasRewardLines: false,
      }),
    ).toBe(true);
    // total_order_count already includes this order because of its reward line.
    expect(
      shouldSkipProgramForUsage({
        limitUsage: true,
        totalOrderCount: 5,
        maxUsage: 5,
        hasRewardLines: true,
      }),
    ).toBe(false);
    expect(
      shouldSkipProgramForUsage({
        limitUsage: true,
        totalOrderCount: 6,
        maxUsage: 5,
        hasRewardLines: true,
      }),
    ).toBe(true);
  });

  test('a program is processed when it has points, a reversal or reward lines', () => {
    const base = {
      appliesOn: 'both',
      hasRewardLines: false,
      isRefund: false,
      pointsIssued: 0,
      reversalUsed: 0,
    };
    expect(shouldProcessProgram(base)).toBe(false);
    expect(shouldProcessProgram({ ...base, pointsIssued: 1 })).toBe(true);
    expect(shouldProcessProgram({ ...base, reversalUsed: -1 })).toBe(true);
    expect(shouldProcessProgram({ ...base, hasRewardLines: true })).toBe(true);
    expect(shouldProcessProgram({ ...base, appliesOn: 'current' })).toBe(false);
    expect(shouldProcessProgram({ ...base, appliesOn: 'current', hasRewardLines: true })).toBe(
      true,
    );
    expect(shouldProcessProgram({ ...base, appliesOn: 'current', isRefund: true })).toBe(false);
  });
});

describe('_get_loyalty_cards_to_credit (pos_order.py:357-386)', () => {
  const program = { id: 7n, isNominative: false, dateTo: null };
  test('reward lines already reference their cards', () => {
    expect(
      planCardsToCredit({
        rewardLineCardIds: [3n, 4n],
        program,
        partnerId: null,
        existingPartnerCardId: null,
        orderId: 9n,
      }),
    ).toEqual({ kind: 'reward-cards', cardIds: [3n, 4n] });
  });
  test('a nominative program needs a customer and reuses their card', () => {
    expect(
      planCardsToCredit({
        rewardLineCardIds: [],
        program: { ...program, isNominative: true },
        partnerId: null,
        existingPartnerCardId: null,
        orderId: 9n,
      }),
    ).toEqual({ kind: 'none' });
    expect(
      planCardsToCredit({
        rewardLineCardIds: [],
        program: { ...program, isNominative: true },
        partnerId: 2n,
        existingPartnerCardId: 8n,
        orderId: 9n,
      }),
    ).toEqual({ kind: 'existing', cardId: 8n });
  });
  test('otherwise a per-order card is created', () => {
    expect(
      planCardsToCredit({
        rewardLineCardIds: [],
        program: { ...program, dateTo: '2027-01-01' },
        partnerId: 2n,
        existingPartnerCardId: null,
        orderId: 9n,
      }),
    ).toEqual({
      kind: 'create',
      values: {
        program_id: 7n,
        partner_id: 2n,
        points: 0,
        expiration_date: '2027-01-01',
        source_pos_order_id: 9n,
      },
    });
  });
});

describe('history movement grouping (pos_order.py:244-261)', () => {
  test('awarding movements are created before consuming ones', () => {
    expect(
      groupHistoryMovements([
        { cardId: 1n, points: -50 },
        { cardId: 1n, points: 100 },
        { cardId: 2n, points: 0 },
        { cardId: 2n, points: 30 },
      ]),
    ).toEqual([
      {
        awarding: true,
        movements: [
          { cardId: 1n, points: 100 },
          { cardId: 2n, points: 30 },
        ],
      },
      { awarding: false, movements: [{ cardId: 1n, points: -50 }] },
    ]);
  });
});

describe('read_pos_data extras (pos_order.py:30-76)', () => {
  test('new cards to communicate are the ones sourced by the order', () => {
    expect(
      getNewCardsToCommunicate(
        [
          { id: 1n, sourcePosOrderId: 9n },
          { id: 2n, sourcePosOrderId: 8n },
          { id: 3n, sourcePosOrderId: 9n },
        ],
        9n,
      ),
    ).toEqual([1n, 3n]);
  });

  test('future-order coupon cards get a receipt barcode', () => {
    const card = { sourcePosOrderId: 9n, appliesOn: 'future', programType: 'loyalty' };
    expect(getNewCouponCardIds([{ id: 1n, ...card }], [9n])).toEqual([1n]);
    expect(getNewCouponCardIds([{ id: 1n, ...card, programType: 'gift_card' }], [9n])).toEqual([]);
    expect(getNewCouponCardIds([{ id: 1n, ...card }], [8n])).toEqual([]);
  });

  test('gift card lines get their program report unless a physical code was given', () => {
    const line = {
      cardId: 1n,
      cardSourcePosOrderId: 9n,
      cardProgramType: 'gift_card',
      programReportId: 7n,
      giftCardValsCode: null,
    };
    expect(getGiftCardReportByCard([line], [9n])).toEqual(new Map([[1n, 7n]]));
    expect(getGiftCardReportByCard([{ ...line, giftCardValsCode: 'PHYS' }], [9n])).toEqual(
      new Map(),
    );
    expect(getGiftCardReportByCard([{ ...line, cardProgramType: 'ewallet' }], [9n])).toEqual(
      new Map(),
    );
    expect(getGiftCardReportByCard([{ ...line, cardSourcePosOrderId: 8n }], [9n])).toEqual(
      new Map(),
    );
  });

  test('reward program ids are deduplicated in ascending order', () => {
    expect(
      getRewardProgramIds([
        { isRewardLine: true, rewardProgramId: 3n },
        { isRewardLine: true, rewardProgramId: 1n },
        { isRewardLine: false, rewardProgramId: 2n },
        { isRewardLine: true, rewardProgramId: 3n },
      ]),
    ).toEqual([1n, 3n]);
  });
});
