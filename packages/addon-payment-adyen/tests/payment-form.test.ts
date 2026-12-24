import { describe, expect, test } from 'bun:test';

import {
  PAYMENT_STATUS_URL,
  adyenComponentConfiguration,
  classifySubmitOutcome,
  prepareInlineForm,
  shouldHideInputs,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/static/src/interactions/payment_form.js.

describe('adyenComponentConfiguration', () => {
  test('card requires a holder name and excludes Bancontact brands', () => {
    expect(adyenComponentConfiguration('card')).toEqual({
      showPayButton: false,
      hasHolderName: true,
      holderNameRequired: true,
      brands: ['mc', 'visa', 'amex', 'discover'],
    });
  });

  test('PayPal shows its own button and blocks credit/pay-later', () => {
    expect(adyenComponentConfiguration('paypal')).toEqual({
      showPayButton: true,
      style: { disableMaxWidth: true },
      blockPayPalCreditButton: true,
      blockPayPalPayLaterButton: true,
    });
  });

  test('other payment methods keep the minimal configuration', () => {
    expect(adyenComponentConfiguration('ideal')).toEqual({ showPayButton: false });
  });
});

describe('shouldHideInputs', () => {
  test('only PayPal hides the Odoo inputs', () => {
    expect(shouldHideInputs('paypal')).toBe(true);
    expect(shouldHideInputs('card')).toBe(false);
  });
});

describe('prepareInlineForm', () => {
  test('tokens have no component', () => {
    expect(
      prepareInlineForm({ flow: 'token', hasComponent: false, paymentMethodCode: 'card' }),
    ).toEqual({
      instantiate: false,
      setFlow: null,
      hideInputs: false,
    });
  });

  test('an existing component is not re-instantiated but the flow is set', () => {
    expect(
      prepareInlineForm({ flow: 'redirect', hasComponent: true, paymentMethodCode: 'card' }),
    ).toEqual({
      instantiate: false,
      setFlow: 'direct',
      hideInputs: false,
    });
    expect(
      prepareInlineForm({ flow: 'redirect', hasComponent: true, paymentMethodCode: 'paypal' }),
    ).toEqual({
      instantiate: false,
      setFlow: 'direct',
      hideInputs: true,
    });
  });

  test('a new component is instantiated for the direct flow', () => {
    expect(
      prepareInlineForm({ flow: 'redirect', hasComponent: false, paymentMethodCode: 'card' }),
    ).toEqual({
      instantiate: true,
      setFlow: 'direct',
      hideInputs: false,
    });
  });
});

describe('classifySubmitOutcome', () => {
  test('a transaction created in error is a processing error', () => {
    expect(classifySubmitOutcome('error', { resultCode: 'Authorised' })).toBe('processing-error');
  });

  test('a response without a result code is rejected', () => {
    expect(classifySubmitOutcome(undefined, {})).toBe('reject');
  });

  test('a redirect action resolves normally', () => {
    expect(
      classifySubmitOutcome(undefined, {
        resultCode: 'RedirectShopper',
        action: { type: 'redirect' },
      }),
    ).toBe('resolve');
    expect(classifySubmitOutcome(undefined, { resultCode: 'Authorised' })).toBe('resolve');
  });

  test('a non-redirect action hides the inputs', () => {
    expect(
      classifySubmitOutcome(undefined, { resultCode: 'Pending', action: { type: 'threeDS2' } }),
    ).toBe('resolve-hide-inputs');
  });
});

describe('payment status URL', () => {
  test('matches the resolved handler redirect', () => {
    expect(PAYMENT_STATUS_URL).toBe('/payment/status');
  });
});
