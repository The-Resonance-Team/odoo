import { describe, expect, test } from 'bun:test';

import {
  getCardStatus,
  hasSourceOrder,
  isCardExpired,
  isNewReceiptCoupon,
  planGetOrCreatePosCard,
} from '../index';
import type { CardStatusCard } from '../index';

// Odoo 20 source: addons/pos_loyalty/models/loyalty_card.py and
// static/src/app/models/loyalty_card.js. today: 2026-12-20.

const TODAY = '2026-12-20';

function card(overrides: Partial<CardStatusCard> = {}): CardStatusCard {
  return {
    programId: 1n,
    programType: 'gift_card',
    expirationDate: null,
    points: 10,
    partnerId: null,
    historyOrderIds: [0n],
    hasSourceOrder: false,
    ...overrides,
  };
}

describe('isExpired (loyalty_card.js:9-17)', () => {
  test('no date never expires, an end-of-day date compares with today', () => {
    expect(isCardExpired(null, TODAY)).toBe(false);
    expect(isCardExpired(TODAY, TODAY)).toBe(false);
    expect(isCardExpired('2026-12-19', TODAY)).toBe(true);
    expect(isCardExpired('2026-12-21', TODAY)).toBe(false);
  });
});

describe('_has_source_order (loyalty_card.py:27-28)', () => {
  test('the base decision or a POS source order', () => {
    expect(hasSourceOrder(null, false)).toBe(false);
    expect(hasSourceOrder(5n, false)).toBe(true);
    expect(hasSourceOrder(null, true)).toBe(true);
  });
});

describe('_is_new_receipt_coupon (loyalty_card.py:30-40)', () => {
  const base = {
    sourcePosOrderId: 5n,
    orderIds: [5n],
    appliesOn: 'future',
    programType: 'loyalty',
  };
  test('a future-order coupon of these orders is printable', () => {
    expect(isNewReceiptCoupon(base)).toBe(true);
  });
  test('gift cards, eWallets, current programs and foreign sources are not', () => {
    expect(isNewReceiptCoupon({ ...base, programType: 'gift_card' })).toBe(false);
    expect(isNewReceiptCoupon({ ...base, programType: 'ewallet' })).toBe(false);
    expect(isNewReceiptCoupon({ ...base, appliesOn: 'current' })).toBe(false);
    expect(isNewReceiptCoupon({ ...base, orderIds: [6n] })).toBe(false);
    expect(isNewReceiptCoupon({ ...base, sourcePosOrderId: null })).toBe(false);
  });
});

describe('get_card_status (loyalty_card.py:50-64)', () => {
  test('an unknown code reports a positive status but nothing loaded', () => {
    expect(getCardStatus({ card: null, configProgramIds: [1n], today: TODAY })).toEqual({
      status: true,
      inConfig: false,
      hasSourceOrder: false,
    });
  });

  test('a valid gift card is accepted', () => {
    expect(getCardStatus({ card: card(), configProgramIds: [1n], today: TODAY })).toEqual({
      status: true,
      inConfig: true,
      hasSourceOrder: false,
    });
  });

  test('a known card is refused when expired, empty, owned, moved by an order or outside the config', () => {
    for (const invalid of [
      card({ expirationDate: '2026-12-19' }),
      card({ points: 0 }),
      card({ partnerId: 3n }),
      card({ historyOrderIds: [0n, 4n] }),
      card({ programType: 'loyalty' }),
      card({ programId: 2n }),
    ]) {
      const result = getCardStatus({ card: invalid, configProgramIds: [1n], today: TODAY });
      expect(result.status).toBe(false);
    }
    expect(
      getCardStatus({ card: card({ programId: 2n }), configProgramIds: [1n], today: TODAY }),
    ).toEqual({
      status: false,
      inConfig: false,
      hasSourceOrder: false,
    });
  });

  test('the source order flag is only reported for a card in the config', () => {
    expect(
      getCardStatus({ card: card({ hasSourceOrder: true }), configProgramIds: [1n], today: TODAY })
        .hasSourceOrder,
    ).toBe(true);
    expect(
      getCardStatus({
        card: card({ hasSourceOrder: true, programId: 2n }),
        configProgramIds: [1n],
        today: TODAY,
      }).hasSourceOrder,
    ).toBe(false);
  });
});

describe('_get_or_create_pos_card (loyalty_card.py:66-94)', () => {
  const program = { id: 7n, isNominative: false, name: 'Gift Card', dateTo: null };

  test('a nominative program requires a customer', () => {
    expect(
      planGetOrCreatePosCard({
        program: { ...program, isNominative: true },
        partnerId: null,
        code: null,
        expirationDate: null,
        sourceOrderId: null,
        existingCardIdByProgramPartner: null,
        existingCardIdByCode: null,
      }),
    ).toEqual({ kind: 'error', message: 'A customer is required to create a Gift Card card.' });
  });

  test('an existing card is reused by program and partner, or by code', () => {
    expect(
      planGetOrCreatePosCard({
        program: { ...program, isNominative: true },
        partnerId: 3n,
        code: null,
        expirationDate: null,
        sourceOrderId: null,
        existingCardIdByProgramPartner: 11n,
        existingCardIdByCode: null,
      }),
    ).toEqual({ kind: 'existing', cardId: 11n });
    expect(
      planGetOrCreatePosCard({
        program,
        partnerId: 3n,
        code: 'ABC',
        expirationDate: null,
        sourceOrderId: null,
        existingCardIdByProgramPartner: null,
        existingCardIdByCode: 12n,
      }),
    ).toEqual({ kind: 'existing', cardId: 12n });
  });

  test('the created card carries the program, customer, zero points and the end date', () => {
    expect(
      planGetOrCreatePosCard({
        program: { ...program, dateTo: '2027-01-01' },
        partnerId: 3n,
        code: 'ABC',
        expirationDate: null,
        sourceOrderId: 9n,
        existingCardIdByProgramPartner: null,
        existingCardIdByCode: null,
      }),
    ).toEqual({
      kind: 'create',
      values: {
        program_id: 7n,
        partner_id: 3n,
        points: 0,
        expiration_date: '2027-01-01',
        code: 'ABC',
        source_pos_order_id: 9n,
      },
    });
  });

  test('the given expiration date wins and absent code and source add no keys', () => {
    const plan = planGetOrCreatePosCard({
      program,
      partnerId: null,
      code: null,
      expirationDate: '2027-02-02',
      sourceOrderId: null,
      existingCardIdByProgramPartner: null,
      existingCardIdByCode: null,
    });
    expect(plan).toEqual({
      kind: 'create',
      values: { program_id: 7n, partner_id: null, points: 0, expiration_date: '2027-02-02' },
    });
  });
});
