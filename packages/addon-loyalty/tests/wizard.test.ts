import { describe, expect, test } from 'bun:test';

import {
  computeConfirmationMessage,
  computeCouponQty,
  computeWillSendMail,
  getCouponValues,
  getPartnersPlan,
  planBalanceUpdate,
  validateGenerateCoupons,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/wizard/loyalty_generate_wizard.py.

describe('_get_partners (loyalty_generate_wizard.py:42-51)', () => {
  test('only the selected mode searches', () => {
    expect(getPartnersPlan({ mode: 'anonymous', customerIds: [1n], customerTagIds: [2n] })).toEqual(
      { kind: 'all' },
    );
  });
  test('no criterion means all partners, criteria are ORed', () => {
    expect(getPartnersPlan({ mode: 'selected', customerIds: [], customerTagIds: [] })).toEqual({
      kind: 'search',
      domain: [],
    });
    expect(
      getPartnersPlan({ mode: 'selected', customerIds: [1n, 2n], customerTagIds: [] }),
    ).toEqual({ kind: 'search', domain: [['id', 'in', [1n, 2n]]] });
    expect(getPartnersPlan({ mode: 'selected', customerIds: [], customerTagIds: [3n] })).toEqual({
      kind: 'search',
      domain: [['category_id', 'in', [3n]]],
    });
    expect(
      getPartnersPlan({ mode: 'selected', customerIds: [1n, 2n], customerTagIds: [3n] }),
    ).toEqual({
      kind: 'search',
      domain: ['|', ['id', 'in', [1n, 2n]], ['category_id', 'in', [3n]]],
    });
  });
});

describe('wizard computes (loyalty_generate_wizard.py:53-81)', () => {
  test('coupon quantity: selected count, else the stored quantity', () => {
    expect(computeCouponQty({ mode: 'selected', selectedPartnerCount: 5, couponQty: 2 })).toBe(5);
    expect(computeCouponQty({ mode: 'anonymous', selectedPartnerCount: 5, couponQty: 7 })).toBe(7);
    expect(computeCouponQty({ mode: 'anonymous', selectedPartnerCount: 0, couponQty: 0 })).toBe(0);
  });
  test('mail is sent only to selected customers with a creation plan', () => {
    expect(computeWillSendMail({ mode: 'selected', communicationPlanTriggers: ['create'] })).toBe(
      true,
    );
    expect(
      computeWillSendMail({ mode: 'selected', communicationPlanTriggers: ['points_reach'] }),
    ).toBe(false);
    expect(computeWillSendMail({ mode: 'anonymous', communicationPlanTriggers: ['create'] })).toBe(
      false,
    );
  });
  test('the confirmation message follows the Odoo format', () => {
    expect(
      computeConfirmationMessage({ programTypeLabel: 'Coupons', pointsGranted: 1, couponQty: 2.9 }),
    ).toBe("You're about to generate Coupons with a value of 1.0 for 2 customers");
    expect(
      computeConfirmationMessage({
        programTypeLabel: 'Gift Card',
        pointsGranted: 1.5,
        couponQty: 1,
      }),
    ).toBe("You're about to generate Gift Card with a value of 1.5 for 1 customers");
  });
});

describe('coupon values and validation (loyalty_generate_wizard.py:82-116)', () => {
  test('selected customers are set on the coupon, anonymous ones are not', () => {
    expect(
      getCouponValues({ programId: 1n, validUntil: '2027-01-01', mode: 'selected', partnerId: 9n }),
    ).toEqual({ program_id: 1n, expiration_date: '2027-01-01', partner_id: 9n });
    expect(
      getCouponValues({ programId: 1n, validUntil: null, mode: 'anonymous', partnerId: 9n }),
    ).toEqual({ program_id: 1n, expiration_date: null, partner_id: false });
  });
  test('a balance update needs a positive, changed balance', () => {
    expect(planBalanceUpdate({ oldBalance: 10, newBalance: 10, description: null })).toEqual({
      kind: 'error',
      message: 'New Balance should be positive and different then old balance.',
    });
    expect(planBalanceUpdate({ oldBalance: 10, newBalance: -1, description: null })).toEqual({
      kind: 'error',
      message: 'New Balance should be positive and different then old balance.',
    });
    expect(planBalanceUpdate({ oldBalance: 10, newBalance: 5, description: 'fix' })).toEqual({
      kind: 'adjust',
      difference: -5,
      description: 'fix',
    });
    expect(planBalanceUpdate({ oldBalance: 10, newBalance: 15, description: null })).toEqual({
      kind: 'adjust',
      difference: 5,
      description: 'Gift for customer',
    });
  });
  test('a program is required and the quantity must be positive', () => {
    expect(validateGenerateCoupons([{ programId: null, couponQty: 1 }])).toBe(
      'Can not generate coupon, no program is set.',
    );
    expect(validateGenerateCoupons([{ programId: 1n, couponQty: 0 }])).toBe('Invalid quantity.');
    expect(validateGenerateCoupons([{ programId: 1n, couponQty: 1 }])).toBeNull();
  });
});
