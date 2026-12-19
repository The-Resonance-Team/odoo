import { describe, expect, test } from 'bun:test';

import {
  checkLoyaltyProductUnlink,
  checkPricelistArchive,
  checkProductArchive,
  computeActiveLoyaltyCardCounts,
  planMergeLoyaltyCards,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/{wizard/base_partner_merge.py,
// models/product_pricelist.py, models/product_product.py,
// models/product_template.py, models/res_partner.py}.

describe('_merge_loyalty_cards (base_partner_merge.py:12-41)', () => {
  const card = (
    id: bigint,
    programId: bigint,
    programType: 'loyalty' | 'promotion' = 'loyalty',
  ) => ({
    id,
    programId,
    programType,
    appliesOn: 'future' as const,
  });
  test('the destination card survives, else the first one', () => {
    expect(
      planMergeLoyaltyCards({
        cards: [card(10n, 1n), card(11n, 1n), card(12n, 1n)],
        destinationCardIdByProgram: new Map([[1n, 11n]]),
      }),
    ).toEqual([
      {
        programId: 1n,
        finalCardId: 11n,
        archivedCardIds: [10n, 12n],
        movedHistoryCardIds: [10n, 12n],
      },
    ]);
    expect(
      planMergeLoyaltyCards({
        cards: [card(10n, 1n), card(11n, 1n)],
        destinationCardIdByProgram: new Map(),
      }),
    ).toEqual([
      { programId: 1n, finalCardId: 10n, archivedCardIds: [11n], movedHistoryCardIds: [11n] },
    ]);
  });
  test('only nominative programs are merged', () => {
    expect(
      planMergeLoyaltyCards({
        cards: [{ ...card(10n, 1n), appliesOn: 'current' }],
        destinationCardIdByProgram: new Map(),
      }),
    ).toEqual([]);
    expect(
      planMergeLoyaltyCards({
        cards: [card(10n, 1n, 'promotion')],
        destinationCardIdByProgram: new Map(),
      }),
    ).toEqual([]);
  });
});

describe('product and pricelist guards', () => {
  test('an active program blocks its pricelist archive', () => {
    expect(checkPricelistArchive([])).toBeNull();
    expect(checkPricelistArchive(['Program A', 'Program B'])).toBe(
      'This pricelist may not be archived. It is being used for active promotion programs: Program A, Program B',
    );
  });
  test('an active reward blocks archiving its product', () => {
    expect(checkProductArchive({ isBeingArchived: true, hasActiveRewardUsingProduct: true })).toBe(
      'This product may not be archived. It is being used for an active promotion program.',
    );
    expect(
      checkProductArchive({ isBeingArchived: false, hasActiveRewardUsingProduct: true }),
    ).toBeNull();
    expect(
      checkProductArchive({ isBeingArchived: true, hasActiveRewardUsingProduct: false }),
    ).toBeNull();
  });
  test('the gift card and eWallet products may not be deleted', () => {
    expect(
      checkLoyaltyProductUnlink({
        isGiftCardProduct: true,
        isEwalletProduct: false,
        displayName: 'Gift Card',
      }),
    ).toBe(
      "You cannot delete Gift Card as it is used in 'Coupons & Loyalty'. Please archive it instead.",
    );
    expect(
      checkLoyaltyProductUnlink({
        isGiftCardProduct: false,
        isEwalletProduct: false,
        displayName: 'Other',
      }),
    ).toBeNull();
  });
});

describe('_compute_count_active_cards (res_partner.py:16-41)', () => {
  const today = '2026-12-20';
  const partners = [
    { id: 1n, parentId: null },
    { id: 2n, parentId: 1n },
    { id: 3n, parentId: 2n },
  ];
  const card = (partnerId: bigint, overrides: Record<string, unknown> = {}) => ({
    partnerId,
    companyId: null,
    points: 5,
    programActive: true,
    expirationDate: null,
    ...overrides,
  });
  test('counts roll up to the ancestors in the computed set', () => {
    const counts = computeActiveLoyaltyCardCounts({
      partners,
      companyIds: [1n],
      today,
      cards: [
        card(3n),
        card(2n, { companyId: 1n, points: 2 }),
        card(2n, { companyId: 2n }),
        card(2n, { points: 0 }),
        card(2n, { programActive: false }),
        card(2n, { expirationDate: '2026-12-19' }),
        card(2n, { expirationDate: today, points: 1 }),
        card(4n),
      ],
    });
    expect([...counts]).toEqual([
      [1n, 3],
      [2n, 3],
      [3n, 1],
    ]);
  });
});
