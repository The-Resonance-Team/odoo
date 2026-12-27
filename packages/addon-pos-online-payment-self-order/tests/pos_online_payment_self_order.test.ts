import { describe, expect, it } from 'bun:test';

import {
  SELF_ORDER_CONFIG_FIELDS,
  SELF_ORDER_ONLINE_PAYMENT_CONSTRAINT_ERROR,
  SELF_ORDER_ORDER_LOAD_FIELDS,
  SELF_ORDER_TRANSLATION_MODULE,
  addSelfOrderPrimaryColor,
  checkSelfOrderOnlinePaymentMethod,
  computeUseSelfOrderOnlinePayment,
  extractCheckPosOrderSelfOrderPayment,
  hasSelfOrderOnlinePaymentMethod,
  hasValidSelfPaymentMethod,
  planOnlinePaymentStatus,
  planTransactionPostProcess,
  planWriteUseSelfOrderOnlinePayment,
  resolveCreateUseSelfOrderOnlinePayment,
  selectOnlinePaymentMethod,
  selfOrderPaymentMethodDomain,
  shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount,
  translationFrontendModulesWithSelfOrder,
} from '../index';

describe('pos_online_payment_self_order config', () => {
  it('detects a configured self-order online payment method', () => {
    expect(hasSelfOrderOnlinePaymentMethod({ selfOrderOnlinePaymentMethodId: 7 })).toBe(true);
    expect(hasSelfOrderOnlinePaymentMethod({ selfOrderOnlinePaymentMethodId: false })).toBe(false);
    expect(hasSelfOrderOnlinePaymentMethod({ selfOrderOnlinePaymentMethodId: null })).toBe(false);
  });

  it('rejects mobile/each configs whose method has no published provider for the currency', () => {
    const result = checkSelfOrderOnlinePaymentMethod({
      selfOrderingMode: 'mobile',
      selfOrderingServiceMode: 'each',
      selfOrderOnlinePaymentMethodId: 11,
      hasPublishedProviderSupportingCurrency: false,
    });
    expect(result).toEqual({ ok: false, reason: SELF_ORDER_ONLINE_PAYMENT_CONSTRAINT_ERROR });
  });

  it('allows the constraint when a supporting provider exists or the mode does not require it', () => {
    expect(
      checkSelfOrderOnlinePaymentMethod({
        selfOrderingMode: 'mobile',
        selfOrderingServiceMode: 'each',
        selfOrderOnlinePaymentMethodId: 11,
        hasPublishedProviderSupportingCurrency: true,
      }),
    ).toEqual({ ok: true });

    expect(
      checkSelfOrderOnlinePaymentMethod({
        selfOrderingMode: 'mobile',
        selfOrderingServiceMode: 'table',
        selfOrderOnlinePaymentMethodId: 11,
        hasPublishedProviderSupportingCurrency: false,
      }),
    ).toEqual({ ok: true });

    expect(
      checkSelfOrderOnlinePaymentMethod({
        selfOrderingMode: 'kiosk',
        selfOrderingServiceMode: 'each',
        selfOrderOnlinePaymentMethodId: 11,
        hasPublishedProviderSupportingCurrency: false,
      }),
    ).toEqual({ ok: true });
  });

  it('treats a configured mobile self-order online method as a valid self payment method', () => {
    expect(
      hasValidSelfPaymentMethod({
        superHasValidSelfPaymentMethod: false,
        selfOrderingMode: 'mobile',
        selfOrderOnlinePaymentMethodId: 5,
      }),
    ).toBe(true);

    expect(
      hasValidSelfPaymentMethod({
        superHasValidSelfPaymentMethod: true,
        selfOrderingMode: 'mobile',
        selfOrderOnlinePaymentMethodId: false,
      }),
    ).toBe(true);

    expect(
      hasValidSelfPaymentMethod({
        superHasValidSelfPaymentMethod: false,
        selfOrderingMode: 'kiosk',
        selfOrderOnlinePaymentMethodId: 5,
      }),
    ).toBe(false);
  });

  it('exposes the self-order config field loaded by POS self data', () => {
    expect(SELF_ORDER_CONFIG_FIELDS).toEqual(['self_order_online_payment_method_id']);
  });
});

describe('pos_online_payment_self_order order', () => {
  it('computes the self-order online payment flag from the config method', () => {
    expect(computeUseSelfOrderOnlinePayment({ selfOrderOnlinePaymentMethodId: 3 })).toBe(true);
    expect(computeUseSelfOrderOnlinePayment({ selfOrderOnlinePaymentMethodId: false })).toBe(false);
  });

  it('forces create flag from config when missing or truthy, keeps explicit false', () => {
    const config = { selfOrderOnlinePaymentMethodId: 9 };
    const noMethod = { selfOrderOnlinePaymentMethodId: false as const };

    expect(
      resolveCreateUseSelfOrderOnlinePayment({ useSelfOrderOnlinePayment: undefined, config }),
    ).toBe(true);
    expect(
      resolveCreateUseSelfOrderOnlinePayment({ useSelfOrderOnlinePayment: true, config: noMethod }),
    ).toBe(false);
    expect(
      resolveCreateUseSelfOrderOnlinePayment({ useSelfOrderOnlinePayment: false, config }),
    ).toBe(false);
  });

  it('guards writes: only draft orders change, enabling requires a configured method', () => {
    const plan = planWriteUseSelfOrderOnlinePayment(
      [
        { id: 1, state: 'draft', config: { selfOrderOnlinePaymentMethodId: 7 } },
        { id: 2, state: 'paid', config: { selfOrderOnlinePaymentMethodId: 7 } },
        { id: 3, state: 'draft', config: { selfOrderOnlinePaymentMethodId: false } },
      ],
      true,
    );
    expect(plan).toEqual({ canChangeIds: [1], cannotChangeIds: [2, 3] });

    expect(
      planWriteUseSelfOrderOnlinePayment(
        [
          { id: 3, state: 'draft', config: { selfOrderOnlinePaymentMethodId: false } },
          { id: 4, state: 'cancel', config: { selfOrderOnlinePaymentMethodId: false } },
        ],
        false,
      ),
    ).toEqual({ canChangeIds: [3], cannotChangeIds: [4] });
  });

  it('selects the self-order online payment method only for self-order online orders', () => {
    expect(
      selectOnlinePaymentMethod({
        useSelfOrderOnlinePayment: true,
        selfOrderOnlinePaymentMethodId: 22,
        fallbackOnlinePaymentMethodId: 99,
      }),
    ).toBe(22);

    expect(
      selectOnlinePaymentMethod({
        useSelfOrderOnlinePayment: true,
        selfOrderOnlinePaymentMethodId: null,
        fallbackOnlinePaymentMethodId: 99,
      }),
    ).toBe(false);

    expect(
      selectOnlinePaymentMethod({
        useSelfOrderOnlinePayment: false,
        selfOrderOnlinePaymentMethodId: 22,
        fallbackOnlinePaymentMethodId: 99,
      }),
    ).toBe(99);
  });

  it('marks self-order online payment when frontend cancels with a zero next amount', () => {
    expect(
      shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount({
        paidOrder: false,
        deleted: false,
        nextOnlinePaymentAmount: 0,
        isZeroWithCurrencyRounding: true,
        configHasSelfOrderOnlinePaymentMethod: true,
      }),
    ).toBe(true);

    expect(
      shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount({
        paidOrder: false,
        deleted: false,
        nextOnlinePaymentAmount: 0,
        isZeroWithCurrencyRounding: true,
        configHasSelfOrderOnlinePaymentMethod: false,
      }),
    ).toBe(false);

    expect(
      shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount({
        paidOrder: false,
        deleted: false,
        nextOnlinePaymentAmount: false,
        isZeroWithCurrencyRounding: true,
        configHasSelfOrderOnlinePaymentMethod: true,
      }),
    ).toBe(false);

    expect(
      shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount({
        paidOrder: true,
        deleted: false,
        nextOnlinePaymentAmount: 0,
        isZeroWithCurrencyRounding: true,
        configHasSelfOrderOnlinePaymentMethod: true,
      }),
    ).toBe(false);
  });

  it('plans online payment status notifications', () => {
    expect(planOnlinePaymentStatus('success', 10)).toEqual({
      shouldSendOrder: true,
      notification: { status: 'success', orderId: 10 },
    });
    expect(planOnlinePaymentStatus('progress', 10)).toEqual({
      shouldSendOrder: false,
      notification: { status: 'progress', orderId: 10 },
    });
    expect(planOnlinePaymentStatus('fail', 10)).toEqual({
      shouldSendOrder: false,
      notification: { status: 'fail', orderId: 10 },
    });
  });

  it('exposes self-order order load fields and check_pos_order payload propagation', () => {
    expect(SELF_ORDER_ORDER_LOAD_FIELDS).toEqual([
      'online_payment_method_id',
      'next_online_payment_amount',
    ]);
    expect(extractCheckPosOrderSelfOrderPayment({ use_self_order_online_payment: true })).toEqual({
      useSelfOrderOnlinePayment: true,
    });
    expect(extractCheckPosOrderSelfOrderPayment(undefined)).toEqual({
      useSelfOrderOnlinePayment: undefined,
    });
  });
});

describe('pos_online_payment_self_order payment', () => {
  it('builds self-order payment method domain for kiosk mode', () => {
    const domain = selfOrderPaymentMethodDomain({
      superDomain: ['id', '=', -1],
      config: {
        selfOrderingMode: 'kiosk',
        paymentMethodIds: [1, 2],
        selfOrderOnlinePaymentMethodId: 9,
      },
    });
    expect(domain).toEqual([
      '|',
      ['&', ['type', '=', 'online'], ['id', 'in', [1, 2]]],
      ['id', '=', -1],
    ]);
  });

  it('builds self-order payment method domain for non-kiosk configured method', () => {
    const domain = selfOrderPaymentMethodDomain({
      superDomain: ['id', '=', -1],
      config: {
        selfOrderingMode: 'mobile',
        paymentMethodIds: [1, 2],
        selfOrderOnlinePaymentMethodId: 9,
      },
    });
    expect(domain).toEqual(['|', ['id', '=', 9], ['id', '=', -1]]);
  });

  it('falls back to the super domain when no self-order online method applies', () => {
    const superDomain = ['id', '=', -1] as const;
    expect(
      selfOrderPaymentMethodDomain({
        superDomain,
        config: {
          selfOrderingMode: 'mobile',
          paymentMethodIds: [1],
          selfOrderOnlinePaymentMethodId: false,
        },
      }),
    ).toEqual(superDomain);
  });

  it('plans post-process actions for authorized/done txs and sends receipt only from draft', () => {
    const actions = planTransactionPostProcess([
      { id: 1, posOrderId: 10, state: 'done', previousPosOrderState: 'draft' },
      { id: 2, posOrderId: 11, state: 'authorized', previousPosOrderState: 'paid' },
      { id: 3, posOrderId: 12, state: 'pending', previousPosOrderState: 'draft' },
      { id: 4, posOrderId: null, state: 'done', previousPosOrderState: 'draft' },
    ]);

    expect(actions).toEqual([
      {
        transactionId: 1,
        posOrderId: 10,
        sendSelfOrderReceipt: true,
        notification: { shouldSendOrder: true, notification: { status: 'success', orderId: 10 } },
      },
      {
        transactionId: 2,
        posOrderId: 11,
        sendSelfOrderReceipt: false,
        notification: { shouldSendOrder: true, notification: { status: 'success', orderId: 11 } },
      },
    ]);
  });

  it('exposes the translation module name for frontend modules', () => {
    expect(SELF_ORDER_TRANSLATION_MODULE).toBe('pos_online_payment_self_order');
    expect(translationFrontendModulesWithSelfOrder(['point_of_sale'])).toEqual([
      'point_of_sale',
      'pos_online_payment_self_order',
    ]);
  });
});

describe('pos_online_payment_self_order payment status', () => {
  it('adds the self-order primary color to payment status values', () => {
    expect(addSelfOrderPrimaryColor({ state: 'ok' }, { selfOrderPrimaryColor: '#112233' })).toEqual(
      {
        state: 'ok',
        pos_primary_color: '#112233',
      },
    );
  });
});
