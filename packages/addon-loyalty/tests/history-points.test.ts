import { describe, expect, test } from 'bun:test';

import type { LoyaltyHistoryLine } from '../index';
import {
  compareFifo,
  drawPointsFromAwards,
  getPointsByCard,
  getPointsData,
  getPointsLeftPerAward,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_history.py.
// today: 2026-12-20.

const TODAY = '2026-12-20';

function line(
  overrides: Partial<LoyaltyHistoryLine> & { id: bigint; cardId: bigint },
): LoyaltyHistoryLine {
  return { issued: 0, used: 0, ...overrides };
}

describe('_get_points_data (loyalty_history.py:137-163)', () => {
  const lines: LoyaltyHistoryLine[] = [
    line({ id: 1n, cardId: 10n, issued: 100, expirationDate: '2026-01-01' }),
    line({ id: 2n, cardId: 10n, issued: 50 }),
    line({ id: 3n, cardId: 10n, used: 30, linkedLoyaltyHistoryId: 2n }),
    line({ id: 4n, cardId: 10n, used: 20, linkedLoyaltyHistoryId: 1n }),
    line({ id: 5n, cardId: 11n, issued: 5, expirationDate: TODAY }),
    line({ id: 6n, cardId: 11n, used: 2, linkedLoyaltyHistoryId: 999n }),
  ];

  test('expired rows and rows linked to an expired award are skipped', () => {
    expect(getPointsData(lines, { today: TODAY })).toEqual([
      { cardId: 10n, issued: 50, used: 30 },
      { cardId: 11n, issued: 5, used: 2 },
    ]);
  });

  test('an expiration on the current day still counts', () => {
    expect(getPointsData([lines[4]], { today: TODAY })).toEqual([
      { cardId: 11n, issued: 5, used: 0 },
    ]);
  });

  test('a card filter is applied, an empty one means all cards', () => {
    expect(getPointsData(lines, { cards: [11n], today: TODAY })).toEqual([
      { cardId: 11n, issued: 5, used: 2 },
    ]);
    expect(getPointsData(lines, { cards: [], today: TODAY })).toHaveLength(2);
  });
});

describe('_get_points_by_card (loyalty_history.py:124-136)', () => {
  const lines = [
    line({ id: 1n, cardId: 10n, issued: 100 }),
    line({ id: 2n, cardId: 10n, used: 40 }),
    line({ id: 3n, cardId: 11n, issued: 7 }),
  ];
  test('balance per card in the cards order, zero without history', () => {
    expect([...getPointsByCard([11n, 12n, 10n], lines, TODAY)]).toEqual([
      [11n, 7],
      [12n, 0],
      [10n, 60],
    ]);
  });
});

describe('FIFO_ORDER (loyalty_history.py:11)', () => {
  test('expiration ascending with null last, then date, then id', () => {
    const rows = [
      line({ id: 3n, cardId: 1n, pointsChangedDate: '2026-01-02' }),
      line({ id: 2n, cardId: 1n, expirationDate: '2026-02-01' }),
      line({ id: 1n, cardId: 1n, expirationDate: '2026-01-01' }),
      line({ id: 4n, cardId: 1n, pointsChangedDate: '2026-01-01' }),
    ];
    expect([...rows].sort(compareFifo).map((row) => row.id)).toEqual([1n, 2n, 4n, 3n]);
  });
});

describe('_get_points_left_per_award (loyalty_history.py:164-190)', () => {
  const lines = [
    line({ id: 1n, cardId: 10n, issued: 100, pointsChangedDate: '2026-01-01' }),
    line({
      id: 2n,
      cardId: 10n,
      issued: 50,
      expirationDate: '2026-12-31',
      pointsChangedDate: '2026-01-02',
    }),
    line({ id: 3n, cardId: 10n, issued: 10, expirationDate: '2026-01-01' }),
    line({ id: 4n, cardId: 10n, used: 30, linkedLoyaltyHistoryId: 1n }),
    line({ id: 5n, cardId: 10n, used: 60, linkedLoyaltyHistoryId: 2n }),
    line({ id: 6n, cardId: 10n, used: 5, linkedLoyaltyHistoryId: 1n }),
  ];
  test('unexpired awards in FIFO order with what is left after linked use', () => {
    const result = getPointsLeftPerAward(lines, [10n], TODAY);
    expect(result.awards.map((award) => award.id)).toEqual([2n, 1n]);
    expect([...result.pointsLeft]).toEqual([
      [2n, -10],
      [1n, 65],
    ]);
  });
  test('no card means no award', () => {
    expect(getPointsLeftPerAward(lines, [], TODAY).awards).toEqual([]);
  });
});

describe('_draw_points_from_awards (loyalty_history.py:191-213)', () => {
  const awards = [
    line({ id: 1n, cardId: 10n, issued: 5 }),
    line({ id: 2n, cardId: 10n, issued: 10 }),
  ];
  const values = { card_id: 10n, issued: 0 };

  test('draws oldest first and stops when covered', () => {
    const result = drawPointsFromAwards(
      awards,
      new Map([
        [1n, 5],
        [2n, 10],
      ]),
      12,
      values,
    );
    expect(result.createVals).toEqual([
      { ...values, used: 5, linked_loyalty_history_id: 1n },
      { ...values, used: 7, linked_loyalty_history_id: 2n },
    ]);
    expect(result.points).toBe(0);
    expect([...result.pointsLeft]).toEqual([
      [1n, 0],
      [2n, 3],
    ]);
  });

  test('skips exhausted awards and returns what no award covers', () => {
    const result = drawPointsFromAwards(
      awards,
      new Map([
        [1n, 0],
        [2n, 3],
      ]),
      10,
      values,
    );
    expect(result.createVals).toEqual([{ ...values, used: 3, linked_loyalty_history_id: 2n }]);
    expect(result.points).toBe(7);
  });

  test('the input map is not mutated', () => {
    const left = new Map([[1n, 5]]);
    drawPointsFromAwards(awards, left, 2, values);
    expect([...left]).toEqual([[1n, 5]]);
  });
});
