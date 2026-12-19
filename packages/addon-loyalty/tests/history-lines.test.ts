import { describe, expect, test } from 'bun:test';

import type { LoyaltyHistoryLine } from '../index';
import {
  computeHistoryExpirationDate,
  getHistoryLinesValues,
  planSettleOutstandingDebt,
  validateHistoryLine,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_history.py.
// today: 2026-12-20.

const TODAY = '2026-12-20';

function line(
  overrides: Partial<LoyaltyHistoryLine> & { id: bigint; cardId: bigint },
): LoyaltyHistoryLine {
  return { issued: 0, used: 0, ...overrides };
}

const loyaltyCard = { id: 10n, programType: 'loyalty' };
const ewalletCard = { id: 11n, programType: 'ewallet' };
const awards = [
  line({ id: 1n, cardId: 10n, issued: 10, pointsChangedDate: '2026-01-01' }),
  line({ id: 2n, cardId: 10n, issued: 5, pointsChangedDate: '2026-01-02' }),
];

describe('_get_history_lines_values (loyalty_history.py:273-313)', () => {
  test('no movement, no line', () => {
    expect(
      getHistoryLinesValues({ card: loyaltyCard, values: {}, points: 0, lines: [], today: TODAY }),
    ).toEqual([]);
  });

  test('a positive movement is one award line', () => {
    expect(
      getHistoryLinesValues({
        card: loyaltyCard,
        values: { description: 'grant' },
        points: 50,
        lines: [],
        today: TODAY,
      }),
    ).toEqual([{ description: 'grant', card_id: 10n, issued: 50, used: 0 }]);
  });

  test('a consumption draws from the awards, oldest first', () => {
    expect(
      getHistoryLinesValues({
        card: loyaltyCard,
        values: { description: 'spend' },
        points: -12,
        lines: awards,
        today: TODAY,
      }),
    ).toEqual([
      { description: 'spend', card_id: 10n, issued: 0, used: 10, linked_loyalty_history_id: 1n },
      { description: 'spend', card_id: 10n, issued: 0, used: 2, linked_loyalty_history_id: 2n },
    ]);
  });

  test('what no award covers is an unlinked debt line', () => {
    expect(
      getHistoryLinesValues({
        card: loyaltyCard,
        values: {},
        points: -20,
        lines: awards,
        today: TODAY,
      }),
    ).toEqual([
      { card_id: 10n, issued: 0, used: 10, linked_loyalty_history_id: 1n },
      { card_id: 10n, issued: 0, used: 5, linked_loyalty_history_id: 2n },
      { card_id: 10n, issued: 0, used: 5 },
    ]);
  });

  test('only loyalty programs draw from awards', () => {
    expect(
      getHistoryLinesValues({
        card: ewalletCard,
        values: {},
        points: -7,
        lines: awards,
        today: TODAY,
      }),
    ).toEqual([{ card_id: 11n, issued: 0, used: 7 }]);
  });
});

describe('_settle_outstanding_debt (loyalty_history.py:214-272)', () => {
  const debts = [
    line({
      id: 10n,
      cardId: 10n,
      used: 8,
      description: 'debt A',
      pointsChangedDate: '2026-01-01',
    }),
    line({
      id: 11n,
      cardId: 10n,
      used: 3,
      description: 'debt B',
      pointsChangedDate: '2026-01-02',
    }),
  ];
  const award = line({ id: 1n, cardId: 10n, issued: 10, pointsChangedDate: '2026-01-03' });

  test('debts are redrawn from the awards and split per award', () => {
    const plan = planSettleOutstandingDebt({
      cards: [loyaltyCard],
      lines: [...debts, award],
      today: TODAY,
      isSettling: false,
    });
    expect(plan?.settledDebtIds).toEqual([10n, 11n]);
    expect(plan?.createVals).toEqual([
      {
        card_id: 10n,
        description: 'debt A',
        order_model: undefined,
        order_id: undefined,
        points_changed_date: '2026-01-01',
        issued: 0,
        used: 8,
        linked_loyalty_history_id: 1n,
      },
      {
        card_id: 10n,
        description: 'debt B',
        order_model: undefined,
        order_id: undefined,
        points_changed_date: '2026-01-02',
        issued: 0,
        used: 2,
        linked_loyalty_history_id: 1n,
      },
      {
        card_id: 10n,
        description: 'debt B',
        order_model: undefined,
        order_id: undefined,
        points_changed_date: '2026-01-02',
        issued: 0,
        used: 1,
      },
    ]);
  });

  test('nothing to settle returns null', () => {
    expect(
      planSettleOutstandingDebt({
        cards: [loyaltyCard],
        lines: [],
        today: TODAY,
        isSettling: false,
      }),
    ).toBeNull();
    expect(
      planSettleOutstandingDebt({
        cards: [loyaltyCard],
        lines: [...debts, award],
        today: TODAY,
        isSettling: true,
      }),
    ).toBeNull();
  });

  test('non-loyalty cards and debts without a covering award are left alone', () => {
    expect(
      planSettleOutstandingDebt({
        cards: [ewalletCard],
        lines: debts.map((debt) => ({ ...debt, cardId: 11n })),
        today: TODAY,
        isSettling: false,
      }),
    ).toBeNull();
    expect(
      planSettleOutstandingDebt({
        cards: [loyaltyCard],
        lines: [debts[0], { ...award, expirationDate: '2026-01-01' }],
        today: TODAY,
        isSettling: false,
      }),
    ).toBeNull();
  });
});

describe('expiration of new awards (loyalty_history.py:71-81)', () => {
  const base = {
    issued: 10,
    hasLinkedHistory: false,
    hasExpirationDateKey: false,
    cardProgramType: 'loyalty',
    programExpireAfter: 30,
    today: '2026-12-20',
  };
  test('loyalty points expire after the program delay', () => {
    expect(computeHistoryExpirationDate(base)).toBe('2027-01-19');
  });
  test('every guard leaves the date unset', () => {
    expect(computeHistoryExpirationDate({ ...base, issued: 0 })).toBeNull();
    expect(computeHistoryExpirationDate({ ...base, hasLinkedHistory: true })).toBeNull();
    expect(computeHistoryExpirationDate({ ...base, hasExpirationDateKey: true })).toBeNull();
    expect(computeHistoryExpirationDate({ ...base, cardProgramType: 'ewallet' })).toBeNull();
    expect(computeHistoryExpirationDate({ ...base, programExpireAfter: 0 })).toBeNull();
  });
});

describe('loyalty.history SQL constraints (loyalty_history.py:60-68)', () => {
  test('a line awards or consumes, never both, and never negatively', () => {
    expect(validateHistoryLine({ issued: 1, used: 1 })).toEqual([
      'A history line either awards or consumes points, never both.',
    ]);
    expect(validateHistoryLine({ issued: -1, used: 0 })).toEqual([
      'A history line cannot award or consume a negative amount of points.',
    ]);
    expect(validateHistoryLine({ issued: 1, used: 0 })).toEqual([]);
  });
});
