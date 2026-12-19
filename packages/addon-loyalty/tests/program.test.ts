import { describe, expect, test } from 'bun:test';

import {
  checkDateFromDateTo,
  checkPricelistCurrency,
  checkProgramUnlink,
  checkRewardIds,
  computeCouponCountDisplay,
  computeCurrencyId,
  computeIsNominative,
  computeIsPaymentProgram,
  computeMailTemplateId,
  computePaymentProgramDiscountProductId,
  computePortalPointName,
  computeTotalOrderCount,
  planActivePropagation,
  planMailTemplateInverse,
  planValidProducts,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_program.py.

describe('computeIsNominative (loyalty_program.py:272-278)', () => {
  test('both applies is always nominative', () => {
    expect(computeIsNominative({ programType: 'promotion', appliesOn: 'both' })).toBe(true);
  });
  test('future is nominative only for ewallet and loyalty', () => {
    expect(computeIsNominative({ programType: 'loyalty', appliesOn: 'future' })).toBe(true);
    expect(computeIsNominative({ programType: 'ewallet', appliesOn: 'future' })).toBe(true);
    expect(computeIsNominative({ programType: 'coupons', appliesOn: 'future' })).toBe(false);
    expect(computeIsNominative({ programType: 'loyalty', appliesOn: 'current' })).toBe(false);
  });
});

describe('computeIsPaymentProgram (loyalty_program.py:279-283)', () => {
  test('only gift cards and eWallets are payment programs', () => {
    expect(computeIsPaymentProgram('gift_card')).toBe(true);
    expect(computeIsPaymentProgram('ewallet')).toBe(true);
    expect(computeIsPaymentProgram('loyalty')).toBe(false);
  });
});

describe('computeCouponCountDisplay (loyalty_program.py:226-234)', () => {
  test('count is a %i and the item name follows', () => {
    expect(computeCouponCountDisplay({ couponCount: 5, programType: 'coupons' })).toBe('5 Coupons');
    expect(computeCouponCountDisplay({ couponCount: 5.9, programType: 'ewallet' })).toBe(
      '5 eWallets',
    );
  });
  test('a false count is zero', () => {
    expect(computeCouponCountDisplay({ couponCount: false, programType: 'promotion' })).toBe(
      '0 Promos',
    );
  });
});

describe('computePaymentProgramDiscountProductId (loyalty_program.py:284-293)', () => {
  test('first reward product for a payment program only', () => {
    expect(
      computePaymentProgramDiscountProductId({
        isPaymentProgram: true,
        rewardDiscountLineProductIds: [7n, 8n],
      }),
    ).toBe(7n);
    expect(
      computePaymentProgramDiscountProductId({
        isPaymentProgram: true,
        rewardDiscountLineProductIds: [],
      }),
    ).toBeNull();
    expect(
      computePaymentProgramDiscountProductId({
        isPaymentProgram: false,
        rewardDiscountLineProductIds: [7n],
      }),
    ).toBeNull();
  });
});

describe('mail template compute and inverse (loyalty_program.py:235-257)', () => {
  test('the first non-empty template wins', () => {
    expect(computeMailTemplateId([false, null, 3n, 4n])).toBe(3n);
    expect(computeMailTemplateId([])).toBeNull();
  });
  test('only gift cards and eWallets have the inverse', () => {
    expect(
      planMailTemplateInverse({
        programType: 'loyalty',
        mailTemplateId: 3n,
        communicationPlanCount: 1,
      }),
    ).toBeNull();
  });
  test('no template clears, no plan creates, plans are written', () => {
    expect(
      planMailTemplateInverse({
        programType: 'gift_card',
        mailTemplateId: null,
        communicationPlanCount: 2,
      }),
    ).toEqual({ kind: 'clear' });
    expect(
      planMailTemplateInverse({
        programType: 'ewallet',
        mailTemplateId: 3n,
        communicationPlanCount: 0,
      }),
    ).toEqual({ kind: 'create', values: { trigger: 'create', mail_template_id: 3n } });
    expect(
      planMailTemplateInverse({
        programType: 'gift_card',
        mailTemplateId: 3n,
        communicationPlanCount: 2,
      }),
    ).toEqual({ kind: 'write', values: { trigger: 'create', mail_template_id: 3n } });
  });
});

describe('computeCurrencyId and computePortalPointName (loyalty_program.py:258-262, 525-531)', () => {
  test('the company currency wins, else the program one', () => {
    expect(computeCurrencyId({ companyCurrencyId: 5n, programCurrencyId: 6n })).toBe(5n);
    expect(computeCurrencyId({ companyCurrencyId: null, programCurrencyId: 6n })).toBe(6n);
  });
  test('payment programs show the currency symbol', () => {
    expect(computePortalPointName({ programType: 'ewallet', currencySymbol: '$' })).toBe('$');
    expect(computePortalPointName({ programType: 'gift_card', currencySymbol: null })).toBe('');
    expect(computePortalPointName({ programType: 'loyalty', currencySymbol: '$' })).toBeNull();
  });
});

describe('total order count (loyalty_program.py:223-225)', () => {
  test('is always zero in the addon', () => {
    expect(computeTotalOrderCount()).toBe(0);
  });
});

describe('program constraints (loyalty_program.py:194-222)', () => {
  test('pricelist currency must match the program currency', () => {
    expect(checkPricelistCurrency([{ programCurrencyId: 1n, pricelistCurrencyId: 1n }])).toBeNull();
    expect(checkPricelistCurrency([{ programCurrencyId: 1n, pricelistCurrencyId: 2n }])).toBe(
      "The loyalty program's currency must be the same as all it's pricelists ones.",
    );
  });
  test('start date must not be after the end date', () => {
    expect(checkDateFromDateTo([{ dateFrom: '2026-02-01', dateTo: '2026-01-01' }])).toBe(
      "The validity period's start date must be anterior or equal to its end date.",
    );
    expect(checkDateFromDateTo([{ dateFrom: '2026-01-01', dateTo: '2026-01-01' }])).toBeNull();
    expect(checkDateFromDateTo([{ dateFrom: '2026-01-01', dateTo: null }])).toBeNull();
  });
  test('a program needs a reward unless the check is skipped', () => {
    expect(checkRewardIds([{ rewardCount: 0 }])).toBe('A program must have at least one reward.');
    expect(checkRewardIds([{ rewardCount: 0 }], true)).toBeNull();
    expect(checkRewardIds([{ rewardCount: 1 }])).toBeNull();
  });
});

describe('planValidProducts (loyalty_program.py:532-544)', () => {
  test('a truthy domain filters, a TRUE domain is all but gift cards, gift cards skip', () => {
    expect(
      planValidProducts([
        { id: 1n, programType: 'promotion', domain: [] },
        { id: 2n, programType: 'gift_card', domain: [] },
        { id: 3n, programType: 'promotion', domain: [['id', 'in', [5n]]] },
      ]),
    ).toEqual([
      { ruleId: 1n, kind: 'all' },
      { ruleId: 2n, kind: 'skipped' },
      { ruleId: 3n, kind: 'filtered', domain: [['id', 'in', [5n]]] },
    ]);
  });
});

describe('planActivePropagation (loyalty_program.py:564-598)', () => {
  test('the program active state is copied to its children', () => {
    expect(
      planActivePropagation([
        {
          id: 1n,
          active: false,
          ruleIds: [2n],
          rewardIds: [3n],
          communicationPlanIds: [4n],
          rewardDiscountLineProductIds: [5n],
        },
      ]),
    ).toEqual([
      {
        programId: 1n,
        active: false,
        ruleIds: [2n],
        rewardIds: [3n],
        communicationPlanIds: [4n],
        discountLineProductIds: [5n],
      },
    ]);
  });
});

describe('checkProgramUnlink (loyalty_program.py:559-563)', () => {
  test('an active program may not be deleted', () => {
    expect(checkProgramUnlink([{ active: true }])).toBe(
      'You can not delete a program in an active state',
    );
    expect(checkProgramUnlink([{ active: false }])).toBeNull();
  });
});
