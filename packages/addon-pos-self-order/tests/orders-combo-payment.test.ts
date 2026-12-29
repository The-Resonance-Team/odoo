import { describe, expect, test } from 'bun:test';

import { COMMAND, checkComboLines, checkPosOrderPayment } from '../orders';

describe('checkPosOrderPayment', () => {
  const paymentLine = {
    amount: 12,
    payment_method_id: 3,
    card_type: 'visa',
    unsafe: 'drop',
  };
  test('kiosk single create payment matching total keeps safe fields', () => {
    const result = checkPosOrderPayment(
      'kiosk',
      { amount_total: 12 },
      [[COMMAND.CREATE, 0, paymentLine]],
      ['extra_safe'],
    );
    expect(result).toEqual([
      [
        COMMAND.CREATE,
        0,
        {
          amount: 12,
          payment_status: 'done',
          payment_method_id: 3,
          card_type: 'visa',
          card_brand: undefined,
          card_no: undefined,
          cardholder_name: undefined,
          payment_ref_no: undefined,
          payment_method_authcode: undefined,
          payment_method_issuer_bank: undefined,
          payment_method_payment_mode: undefined,
          qr_code: undefined,
          transaction_id: undefined,
          ticket: undefined,
          uuid: undefined,
          extra_safe: undefined,
        },
      ],
    ]);
    const optional = result[0] as readonly unknown[];
    expect((optional[2] as Record<string, unknown>).unsafe).toBeUndefined();
  });

  test('non-kiosk, multi-payment, wrong command and mismatched amount are dropped', () => {
    expect(
      checkPosOrderPayment('mobile', { amount_total: 12 }, [[COMMAND.CREATE, 0, paymentLine]]),
    ).toEqual([]);
    expect(
      checkPosOrderPayment('kiosk', { amount_total: 12 }, [
        [COMMAND.CREATE, 0, paymentLine],
        [COMMAND.CREATE, 0, paymentLine],
      ]),
    ).toEqual([]);
    expect(
      checkPosOrderPayment('kiosk', { amount_total: 12 }, [[COMMAND.UPDATE, 1, paymentLine]]),
    ).toEqual([]);
    expect(
      checkPosOrderPayment('kiosk', { amount_total: 12 }, [
        [COMMAND.CREATE, 0, { payment_method_id: 3 }],
      ]),
    ).toEqual([]);
    expect(
      checkPosOrderPayment('kiosk', { amount_total: 13 }, [[COMMAND.CREATE, 0, paymentLine]]),
    ).toEqual([]);
  });
});

describe('checkComboLines', () => {
  const parent = { id: 'p', orderId: 'o', productType: 'combo', comboIds: [7] };
  test('valid combo edges pass', () => {
    expect(() =>
      checkComboLines(
        [
          {
            id: 'p',
            orderId: 'o',
            productId: 10,
            children: [{ id: 'c', orderId: 'o', comboParentId: 'p' }],
          },
          {
            id: 'c',
            orderId: 'o',
            productId: 20,
            comboParent: parent,
            comboItem: { comboId: 7, productId: 20 },
            children: [],
          },
          { id: 'plain', orderId: 'o', productId: 30, children: [] },
        ],
        'o',
      ),
    ).not.toThrow();
  });

  test('foreign parent, wrong product or wrong combo is refused', () => {
    const child = {
      id: 'c',
      orderId: 'o',
      productId: 20,
      comboParent: parent,
      comboItem: { comboId: 7, productId: 20 },
      children: [],
    };
    expect(() =>
      checkComboLines([{ ...child, comboParent: { ...parent, orderId: 'other' } }], 'o'),
    ).toThrow('Invalid combo line');
    expect(() =>
      checkComboLines([{ ...child, comboParent: { ...parent, productType: 'consu' } }], 'o'),
    ).toThrow('Invalid combo line');
    expect(() =>
      checkComboLines([{ ...child, comboItem: { comboId: 8, productId: 20 } }], 'o'),
    ).toThrow('Invalid combo line');
    expect(() =>
      checkComboLines([{ ...child, comboItem: { comboId: 7, productId: 21 } }], 'o'),
    ).toThrow('Invalid combo line');
    expect(() => checkComboLines([{ ...child, comboItem: null }], 'o')).toThrow(
      'Invalid combo line',
    );
  });

  test('foreign child or child not pointing back is refused', () => {
    const parentLine = {
      id: 'p',
      orderId: 'o',
      productId: 10,
      children: [{ id: 'c', orderId: 'other', comboParentId: 'p' }],
    };
    expect(() => checkComboLines([parentLine], 'o')).toThrow('Invalid combo line');
    expect(() =>
      checkComboLines(
        [{ ...parentLine, children: [{ id: 'c', orderId: 'o', comboParentId: 'p2' }] }],
        'o',
      ),
    ).toThrow('Invalid combo line');
  });
});
