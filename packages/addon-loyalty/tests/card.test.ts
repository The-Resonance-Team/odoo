import { describe, expect, test } from 'bun:test';

import {
  checkCardCodeAgainstRules,
  checkExpirationDate,
  checkSingleLoyaltyCardPerPartner,
  computeCardDisplayName,
  computeUseCount,
  formatPoints,
  generateCode,
  getDefaultTemplate,
  getMailAuthor,
  hasSourceOrder,
  planPointsInverse,
  searchPoints,
  selectPointsReachMilestone,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_card.py.
// today: 2026-12-20.

const TODAY = '2026-12-20';

describe('_generate_code (loyalty_card.py:17-21)', () => {
  test('keeps the 11 characters of the uuid between index 7 and -18', () => {
    expect(generateCode('550e8400-e29b-41d4-a716-446655440000')).toBe('0440-e29b-41d4');
  });
});

describe('card checks (loyalty_card.py:59-95)', () => {
  test('display name is program: code', () => {
    expect(computeCardDisplayName('Program', '044X')).toBe('Program: 044X');
  });
  test('an expiry date before today is refused', () => {
    expect(checkExpirationDate('2026-12-19', TODAY)).toBe(
      'The expiry date cannot be in the past. Please select a valid date.',
    );
    expect(checkExpirationDate(TODAY, TODAY)).toBeNull();
    expect(checkExpirationDate(null, TODAY)).toBeNull();
  });
  test('a coupon code may not be a trigger code', () => {
    expect(checkCardCodeAgainstRules(['A'], ['A'])).toBe(
      'A trigger with the same code as one of your coupon already exists.',
    );
    expect(checkCardCodeAgainstRules(['A'], ['B'])).toBeNull();
  });
  test('one loyalty card per partner and program', () => {
    const card = (id: bigint, partnerId: bigint | null, programId: bigint) => ({
      id,
      partnerId,
      programId,
      programType: 'loyalty',
    });
    expect(checkSingleLoyaltyCardPerPartner([card(1n, 5n, 7n), card(2n, 5n, 7n)])).toBe(
      'A customer can only have one active loyalty card per program.',
    );
    expect(checkSingleLoyaltyCardPerPartner([card(1n, 5n, 7n), card(2n, 5n, 8n)])).toBeNull();
    expect(checkSingleLoyaltyCardPerPartner([card(1n, null, 7n), card(2n, null, 7n)])).toBeNull();
    expect(
      checkSingleLoyaltyCardPerPartner([
        { id: 1n, partnerId: 5n, programId: 7n, programType: 'ewallet' },
        { id: 2n, partnerId: 5n, programId: 7n, programType: 'ewallet' },
      ]),
    ).toBeNull();
  });
});

describe('_inverse_points (loyalty_card.py:107-121)', () => {
  test('only non-zero differences at two digits are recorded', () => {
    expect(
      planPointsInverse([
        { cardId: 1n, points: 100.004, stored: 100 },
        { cardId: 2n, points: 100.006, stored: 100 },
        { cardId: 3n, points: 40, stored: 100 },
      ]),
    ).toEqual([
      { cardId: 2n, difference: 100.006 - 100 },
      { cardId: 3n, difference: -60 },
    ]);
  });
});

describe('_format_points (loyalty_card.py:127-135)', () => {
  const currency = { symbol: '$', position: 'before' as const, decimalPlaces: 2, rounding: 0.01 };
  test('the currency format when the point name is its symbol', () => {
    expect(formatPoints({ points: 1234.5, pointName: '$', currency })).toBe('$\u00a01,234.50');
    expect(
      formatPoints({
        points: -1234.5,
        pointName: '$',
        currency: { ...currency, position: 'after' },
      }),
    ).toBe('-\u200b1,234.50\u00a0$');
  });
  test('the plain point format otherwise', () => {
    expect(formatPoints({ points: 10, pointName: 'Points', currency: null })).toBe('10 Points');
    expect(formatPoints({ points: 10.5, pointName: 'Points', currency: null })).toBe(
      '10.50 Points',
    );
    expect(formatPoints({ points: 10, pointName: '', currency: null })).toBe('10 ');
    expect(formatPoints({ points: 10, pointName: '€', currency })).toBe('10 €');
  });
});

describe('_search_points (loyalty_card.py:139-155)', () => {
  const data = [
    { cardId: 1n, issued: 10, used: 0 },
    { cardId: 2n, issued: 10, used: 9.996 },
  ];
  test('= compares rounded at two digits, > compares raw', () => {
    expect(searchPoints({ operator: '=', value: 10, data })).toEqual([['id', 'in', [1n]]]);
    expect(searchPoints({ operator: '=', value: 0, data })).toEqual([['id', 'in', [2n]]]);
    expect(searchPoints({ operator: '>', value: 9.995, data })).toEqual([['id', 'in', [1n]]]);
    expect(searchPoints({ operator: '>', value: 10, data })).toEqual([['id', 'in', []]]);
  });
  test('other operators are not implemented', () => {
    expect(searchPoints({ operator: 'in', value: 10, data })).toBeNull();
  });
});

describe('template and author (loyalty_card.py:156-167)', () => {
  test('the first creation plan template', () => {
    expect(
      getDefaultTemplate([
        { trigger: 'points_reach', mailTemplateId: 1n },
        { trigger: 'create', mailTemplateId: 2n },
        { trigger: 'create', mailTemplateId: 3n },
      ]),
    ).toBe(2n);
    expect(getDefaultTemplate([{ trigger: 'points_reach', mailTemplateId: 1n }])).toBeNull();
  });
  test('internal user, then company, then current company', () => {
    expect(
      getMailAuthor({
        userIsInternal: true,
        userPartnerId: 5n,
        companyPartnerId: 6n,
        envCompanyPartnerId: 7n,
      }),
    ).toBe(5n);
    expect(
      getMailAuthor({
        userIsInternal: false,
        userPartnerId: 5n,
        companyPartnerId: 6n,
        envCompanyPartnerId: 7n,
      }),
    ).toBe(6n);
    expect(
      getMailAuthor({
        userIsInternal: false,
        userPartnerId: 5n,
        companyPartnerId: null,
        envCompanyPartnerId: 7n,
      }),
    ).toBe(7n);
  });
});

describe('_send_points_reach_communication selection (loyalty_card.py:233-266)', () => {
  const milestones = [
    { points: 50, mailTemplateId: 1n },
    { points: 100, mailTemplateId: 2n },
  ];
  test('the highest crossed milestone is chosen', () => {
    expect(
      selectPointsReachMilestone({ oldPoints: 0, newPoints: 60, hasPartner: true, milestones }),
    ).toEqual({ points: 50, mailTemplateId: 1n });
    expect(
      selectPointsReachMilestone({ oldPoints: 40, newPoints: 120, hasPartner: true, milestones }),
    ).toEqual({ points: 100, mailTemplateId: 2n });
    expect(
      selectPointsReachMilestone({ oldPoints: 49, newPoints: 50, hasPartner: true, milestones }),
    ).toEqual({ points: 50, mailTemplateId: 1n });
  });
  test('nothing is sent without a partner, a positive change or milestones', () => {
    expect(
      selectPointsReachMilestone({ oldPoints: 40, newPoints: 120, hasPartner: false, milestones }),
    ).toBeNull();
    expect(
      selectPointsReachMilestone({ oldPoints: 60, newPoints: 40, hasPartner: true, milestones }),
    ).toBeNull();
    expect(
      selectPointsReachMilestone({ oldPoints: 0, newPoints: 60, hasPartner: true, milestones: [] }),
    ).toBeNull();
  });
  test('use count and source order are placeholder override points', () => {
    expect(computeUseCount()).toBe(0);
    expect(hasSourceOrder()).toBe(false);
  });
});
