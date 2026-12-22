import { describe, expect, test } from 'bun:test';

import {
  posQrPopupProps,
  qrisConfirmOutcome,
  qrisConfirmRequest,
  QRIS_UNPAID_DIALOG,
  QRIS_VERIFICATION_ERROR_DIALOG,
  QRIS_VERIFICATION_FAILURE_DIALOG,
} from '@odoo/addon-l10n-id-pos';

// Ported from odoo-old/addons/l10n_id_pos/static/src/app/models/pos_payment.js
// and static/src/app/components/popups/qr_code_popup.js (Odoo 20 @
// 67611077d3ee). The Owl component, dialogs and RPC are replaced by the props
// and decisions the patches compute.

const BASE_PROPS = {
  qrCode: 'data:image/png;base64,qr',
  amount: 'IDR 1,000',
  provider: 'qris',
} as const;

describe('PosPayment.getQrPopupProps (pos_payment.js:5-19)', () => {
  test('the payment method id and order uuid are extracted for the popup', () => {
    expect(posQrPopupProps(BASE_PROPS, { paymentMethodId: 7, orderUuid: '1234512345' })).toEqual({
      ...BASE_PROPS,
      paymentMethod: { id: 7 },
      order: { uuid: '1234512345' },
    });
  });

  test('existing base paymentMethod and order values are merged, not replaced', () => {
    const props = posQrPopupProps(
      { ...BASE_PROPS, paymentMethod: { terminal: 't1' }, order: { name: 'Order 00042' } },
      { paymentMethodId: 7, orderUuid: 'uuid-1' },
    );
    expect(props['paymentMethod']).toEqual({ terminal: 't1', id: 7 });
    expect(props['order']).toEqual({ name: 'Order 00042', uuid: 'uuid-1' });
  });

  test('the ids win over same-named base values', () => {
    const props = posQrPopupProps(
      { paymentMethod: { id: 1 }, order: { uuid: 'old' } },
      { paymentMethodId: 2, orderUuid: 'new' },
    );
    expect(props['paymentMethod']).toEqual({ id: 2 });
    expect(props['order']).toEqual({ uuid: 'new' });
  });

  test('a falsy base object spreads as empty, like base.paymentMethod || {}', () => {
    expect(
      posQrPopupProps(
        { paymentMethod: false, order: null },
        { paymentMethodId: 3, orderUuid: 'u' },
      ),
    ).toEqual({ paymentMethod: { id: 3 }, order: { uuid: 'u' } });
  });

  test('the base props are not mutated', () => {
    const base = { ...BASE_PROPS, paymentMethod: { terminal: 't1' } };
    posQrPopupProps(base, { paymentMethodId: 7, orderUuid: 'u' });
    expect(base.paymentMethod).toEqual({ terminal: 't1' });
    expect(base).not.toHaveProperty('order');
  });
});

describe('QRPopup.confirm pre-check (qr_code_popup.js:23-30)', () => {
  test('a complete popup target requests the verification RPC', () => {
    expect(qrisConfirmRequest({ paymentMethodId: 7, orderUuid: 'uuid-1' })).toEqual({
      kind: 'request',
      paymentMethodId: 7,
      orderUuid: 'uuid-1',
    });
  });

  test('a missing payment method id shows the verification error', () => {
    expect(qrisConfirmRequest({ orderUuid: 'uuid-1' })).toEqual({
      kind: 'blocked',
      dialog: QRIS_VERIFICATION_ERROR_DIALOG,
    });
    expect(qrisConfirmRequest({ paymentMethodId: 0, orderUuid: 'uuid-1' }).kind).toBe('blocked');
  });

  test('a missing order uuid shows the verification error', () => {
    expect(qrisConfirmRequest({ paymentMethodId: 7 })).toEqual({
      kind: 'blocked',
      dialog: QRIS_VERIFICATION_ERROR_DIALOG,
    });
    expect(qrisConfirmRequest({ paymentMethodId: 7, orderUuid: '' }).kind).toBe('blocked');
  });

  test("the dialog text is Odoo's", () => {
    expect(QRIS_VERIFICATION_ERROR_DIALOG).toEqual({
      title: 'Verification Error',
      body: "We couldn't verify the QRIS payment. Please try again.",
    });
  });
});

describe('QRPopup.confirm outcome (qr_code_popup.js:35-59)', () => {
  test('a successful paid check proceeds to super.confirm (test_tour_qris_payment_success)', () => {
    expect(qrisConfirmOutcome({ ok: true, result: true })).toEqual({ kind: 'proceed' });
  });

  test('an unpaid result shows the payment status update (test_tour_qris_payment_fail)', () => {
    expect(qrisConfirmOutcome({ ok: true, result: false })).toEqual({
      kind: 'blocked',
      dialog: QRIS_UNPAID_DIALOG,
    });
    expect(QRIS_UNPAID_DIALOG).toEqual({
      title: 'Payment Status Update',
      body: 'Payment Status returns unpaid',
    });
  });

  test('a thrown RPC shows the failure dialog', () => {
    expect(qrisConfirmOutcome({ ok: false })).toEqual({
      kind: 'blocked',
      dialog: QRIS_VERIFICATION_FAILURE_DIALOG,
    });
    expect(QRIS_VERIFICATION_FAILURE_DIALOG).toEqual({
      title: 'Failure',
      body: 'Failure to verify QRIS payment status',
    });
  });

  test('JavaScript truthiness decides, not a strict boolean', () => {
    for (const result of [0, '', null, undefined]) {
      expect(qrisConfirmOutcome({ ok: true, result })).toEqual({
        kind: 'blocked',
        dialog: QRIS_UNPAID_DIALOG,
      });
    }
    expect(qrisConfirmOutcome({ ok: true, result: {} })).toEqual({ kind: 'proceed' });
  });
});
