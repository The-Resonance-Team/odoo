import { describe, expect, test } from 'bun:test';

import {
  brickContainerId,
  cardBrickSettings,
  directFlowRpcPayload,
  planDirectFlowError,
  planInlineForm,
  planInitiatePaymentFlow,
} from '@odoo/addon-payment-mercado-pago';

// static/src/interactions/payment_form.js (Odoo 20 @ 67611077d3ee). Odoo has
// no JavaScript test for this addon: the cases are derived from the source.

const inlineJson = JSON.stringify({ email: 'a@b.c', public_key: 'pk', locale: 'es-MX' });

function inlineValues(overrides: Record<string, unknown> = {}) {
  return {
    providerId: 1,
    providerCode: 'mercado_pago',
    paymentOptionId: 10,
    paymentMethodCode: 'card',
    flow: 'redirect',
    lastPaymentOptionId: null,
    inlineFormValuesJson: inlineJson,
    amount: 99.5,
    hasBricksBuilder: false,
    ...overrides,
  };
}

describe('_prepareInlineForm (:33-98)', () => {
  test('other providers or methods delegate', () => {
    expect(planInlineForm(inlineValues({ providerCode: 'stripe' }))).toEqual({ kind: 'delegate' });
    expect(planInlineForm(inlineValues({ paymentMethodCode: 'paypal' }))).toEqual({
      kind: 'delegate',
    });
  });

  test('tokens skip the brick', () => {
    expect(planInlineForm(inlineValues({ flow: 'token' }))).toEqual({ kind: 'skip' });
  });

  test('an already mounted payment option only resets the flow', () => {
    expect(planInlineForm(inlineValues({ lastPaymentOptionId: 10 }))).toEqual({
      kind: 'reuse',
      flow: 'direct',
    });
  });

  test('without a public key the redirect flow is kept', () => {
    expect(
      planInlineForm(
        inlineValues({
          inlineFormValuesJson: JSON.stringify({
            email: null,
            public_key: null,
            locale: 'en-US',
          }),
        }),
      ),
    ).toEqual({ kind: 'keep-redirect' });
  });

  test('the card brick is mounted in direct flow', () => {
    const plan = planInlineForm(inlineValues({ hasBricksBuilder: true }));
    expect(plan).toEqual({
      kind: 'mount',
      flow: 'direct',
      publicKey: 'pk',
      locale: 'es-MX',
      email: 'a@b.c',
      settings: cardBrickSettings({ amount: 99.5, email: 'a@b.c' }),
      containerId: 'o_mercado_pago_brick_container_1_10',
      reuseBricksBuilder: true,
    });
  });

  test('invalid inline JSON throws like JSON.parse', () => {
    expect(() => planInlineForm(inlineValues({ inlineFormValuesJson: 'not json' }))).toThrow();
  });
});

describe('brick settings (:71-97)', () => {
  test('the card brick settings', () => {
    const settings = cardBrickSettings({ amount: 5, email: null });
    expect(settings).toEqual({
      initialization: { amount: 5, payer: { email: null } },
      customization: {
        visual: { hideFormTitle: true, hidePaymentButton: true },
        paymentMethods: { maxInstallments: 12 },
      },
      callbacks: { onReady: expect.any(Function), onError: expect.any(Function) },
    });
    expect(settings.callbacks.onReady()).toBeUndefined();
    expect(settings.callbacks.onError()).toBeUndefined();
  });

  test('the container id is provider and payment option scoped', () => {
    expect(brickContainerId(2, 3)).toBe('o_mercado_pago_brick_container_2_3');
  });
});

describe('_initiatePaymentFlow (:111-126)', () => {
  test('tokens and redirect flows delegate', () => {
    expect(
      planInitiatePaymentFlow({ providerCode: 'mercado_pago', flow: 'redirect', formData: null }),
    ).toEqual({ kind: 'delegate' });
    expect(
      planInitiatePaymentFlow({ providerCode: 'stripe', flow: 'direct', formData: {} }),
    ).toEqual({ kind: 'delegate' });
  });

  test('a direct payment without brick data is an error', () => {
    expect(
      planInitiatePaymentFlow({ providerCode: 'mercado_pago', flow: 'direct', formData: null }),
    ).toEqual({ kind: 'error', message: 'Incorrect payment details' });
    expect(
      planInitiatePaymentFlow({ providerCode: 'mercado_pago', flow: 'direct', formData: {} }),
    ).toEqual({ kind: 'continue' });
  });
});

describe('_processDirectFlow (:139-163)', () => {
  test('the RPC payload', () => {
    expect(
      directFlowRpcPayload(
        { reference: 'REF', amount: 1500 },
        { token: 'tok', installments: 3, payment_method_id: 'visa', issuer_id: '71' },
      ),
    ).toEqual({
      reference: 'REF',
      transaction_amount: 1500,
      token: 'tok',
      installments: 3,
      payment_method_brand: 'visa',
      issuer_id: '71',
    });
  });

  test('an RPC error shows the dialog, anything else is rejected', () => {
    expect(planDirectFlowError({ isRpcError: true, message: 'boom' })).toEqual({
      kind: 'dialog',
      title: 'Payment processing failed',
      message: 'boom',
    });
    expect(planDirectFlowError({ isRpcError: false, message: 'boom' })).toEqual({
      kind: 'reject',
    });
  });
});
