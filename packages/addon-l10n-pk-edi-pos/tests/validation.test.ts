import { describe, expect, test } from 'bun:test';

import {
  pkCheckData,
  pkCheckLines,
  pkPaidSendPlan,
  pkReportedLines,
  pkResendPlans,
  pkSendPlan,
  pkUntaxedLines,
  pkWrongWayLines,
} from '@odoo/addon-l10n-pk-edi-pos';

import { config, furtherTax, line, order, payment, product, SANDBOX_TOKEN, tax } from './fixtures';

// Mirrors test_untaxed_line_blocks_the_sale and test_wrong_way_line_blocks_the_sale
// (tests/test_l10n_pk_edi_pos.py:243-271).
describe('_l10n_pk_edi_pos_check_lines (models/pos_order.py:139-155)', () => {
  test('an untaxed line blocks the sale, further tax alone included', () => {
    for (const [_label, taxes] of [
      ['no tax at all', []],
      ['further tax only', [furtherTax(2, 3)]],
    ] as const) {
      const blocked = order({ lines: [line({ taxes })] });
      // The guard is not a check_data error: it blocks the sale instead of failing the submission.
      expect(pkCheckData(blocked, SANDBOX_TOKEN)).toEqual([]);
      expect(pkUntaxedLines(pkReportedLines(blocked))).toHaveLength(1);
      expect(pkCheckLines(blocked)).toEqual([
        'These products have no sales tax, so they cannot be sold: PK Product.',
      ]);
      expect(pkSendPlan(blocked, SANDBOX_TOKEN)).toEqual({
        action: 'blocked',
        error: 'These products have no sales tax, so they cannot be sold: PK Product.',
      });
    }
  });

  test('a line going the other way blocks the sale', () => {
    const mixed = order({ lines: [line({ id: 1, qty: 2 }), line({ id: 2, qty: -1 })] });
    expect(pkCheckData(mixed, SANDBOX_TOKEN)).toEqual([]);
    expect(pkCheckLines(mixed)).toEqual([
      'These lines go against the order and cannot be reported: PK Product.',
    ]);

    const refund = order({ isRefund: true, amountTotal: -234, lines: [line({ qty: -2 })] });
    expect(pkWrongWayLines(refund)).toEqual([]);
    const wrongWayRefund = { ...refund, lines: [line({ qty: 2 })] };
    expect(pkCheckLines(wrongWayRefund)).toEqual([
      'These lines go against the order and cannot be reported: PK Product.',
    ]);
  });

  test('reported lines drop the fee product and zero quantities', () => {
    const feeProduct = product({ id: 99, displayName: 'FBR Service Fee' });
    const reported = order({
      config: config({ serviceFeeProductId: 99 }),
      lines: [line({ id: 1 }), line({ id: 2, product: feeProduct }), line({ id: 3, qty: 0 })],
    });
    expect(pkReportedLines(reported).map((reportedLine) => reportedLine.id)).toEqual([1]);
  });
});

// Mirrors test_bad_data_never_reaches_the_fbr (tests/test_l10n_pk_edi_pos.py:272-297).
describe('_l10n_pk_edi_pos_check_data (models/pos_order.py:157-183)', () => {
  test('a complete order has no error', () => {
    expect(pkCheckData(order(), SANDBOX_TOKEN)).toEqual([]);
  });

  test('every reason is gathered in one pass and a failing order is not submitted', () => {
    const bad = order({
      config: config({ testIdentifier: null }),
      payments: [payment(null)],
      lines: [
        line({ id: 1, product: product({ hsCode: null, defaultCode: null }), qty: 1 }),
        line({
          id: 2,
          product: product({ hsCode: null, defaultCode: null }),
          qty: 1,
          priceUnit: -20,
        }),
      ],
    });
    const errors = pkCheckData(bad, SANDBOX_TOKEN);
    expect(errors).toHaveLength(5);
    expect(errors.map((error) => error.code)).toEqual([
      'fbr_shop_id_missing',
      'fbr_payment_code_missing',
      'fbr_negative_price',
      'fbr_hs_code_missing',
      'fbr_internal_reference_missing',
    ]);
    for (const expected of [
      'FBR Shop ID',
      'FBR Payment Code',
      'negative prices',
      'HS Code',
      'Internal Reference',
    ]) {
      expect(errors.some((error) => error.message.includes(expected))).toBe(true);
    }

    const plan = pkSendPlan(bad, SANDBOX_TOKEN);
    expect(plan.action).toBe('mark_failed');
    if (plan.action !== 'mark_failed') throw new Error('unreachable');
    expect(plan.error.split('\n')).toHaveLength(5);
    expect(plan.error).toContain('FBR Payment Code');
    expect(plan.error).toContain('Internal Reference');
  });

  test('the sandbox token is required in the sandbox', () => {
    expect(pkCheckData(order())).toContainEqual({
      code: 'fbr_shop_token_missing',
      message: 'The FBR Shop Token is not configured on this Point of Sale.',
    });
  });

  test('an order without payment is reported as cash', () => {
    const unpaid = order({ lines: [line({ qty: 1, priceUnit: 0 })], payments: [], amountTotal: 0 });
    expect(pkCheckData(unpaid, SANDBOX_TOKEN)).toEqual([]);
  });
});

describe('send plans (models/pos_order.py:314-368)', () => {
  test('a valid order submits in the sandbox with the sandbox token', () => {
    const plan = pkSendPlan(order(), SANDBOX_TOKEN);
    expect(plan.action).toBe('submit');
    if (plan.action !== 'submit') throw new Error('unreachable');
    expect(plan.mode).toBe('test');
    expect(plan.authToken).toBe(SANDBOX_TOKEN);
    expect(plan.payload.POSID).toBe(900005);
  });

  test('a production config submits to production', () => {
    const plan = pkSendPlan(order({ config: config({ sandbox: false }) }));
    expect(plan.action).toBe('submit');
    if (plan.action !== 'submit') throw new Error('unreachable');
    expect(plan.mode).toBe('prod');
    expect(plan.authToken).toBe('prod-token');
    expect(plan.payload.POSID).toBe(110014);
  });

  test('a disabled or non-Pakistani order is skipped', () => {
    expect(pkSendPlan(order({ config: config({ enabled: false }) }), SANDBOX_TOKEN)).toEqual({
      action: 'skip',
    });
    expect(pkSendPlan(order({ countryCode: 'US' }), SANDBOX_TOKEN)).toEqual({ action: 'skip' });
  });

  test('closing an order submits it unless it is done', () => {
    expect(pkPaidSendPlan(order({ state: 'to_send' }), SANDBOX_TOKEN)?.action).toBe('submit');
    expect(pkPaidSendPlan(order({ state: 'successful_demo' }), SANDBOX_TOKEN)).toBeNull();
    expect(pkPaidSendPlan(order({ state: 'unsuccessful' }), SANDBOX_TOKEN)?.action).toBe('submit');
    expect(pkPaidSendPlan(order({ config: config({ enabled: false }) }), SANDBOX_TOKEN)).toBeNull();
  });

  test('resending retries every order that is not done', () => {
    const orders = [
      order({ id: 1, state: 'unsuccessful' }),
      order({ id: 2, state: 'successful' }),
      order({ id: 3, state: 'to_send' }),
    ];
    expect(pkResendPlans(orders, SANDBOX_TOKEN).map((plan) => plan.action)).toEqual([
      'submit',
      'submit',
    ]);
  });
});

describe('tax selection helpers', () => {
  test('a percent tax is not further tax', () => {
    expect(pkUntaxedLines([line({ taxes: [tax(1, 17)] })])).toEqual([]);
  });
});
