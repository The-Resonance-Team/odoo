import { describe, expect, it } from 'bun:test';

import {
  SELF_ORDER_TRANSLATION_MODULE,
  addSelfOrderPrimaryColor,
  planTransactionPostProcess,
  selfOrderPaymentMethodDomain,
  translationFrontendModulesWithSelfOrder,
} from '../index';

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
