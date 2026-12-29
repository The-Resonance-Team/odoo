import { describe, expect, test } from 'bun:test';

import {
  buildPaypalSdkUrl,
  getButtonVisibilityActions,
  getInlineFormPlan,
  getMethodConfig,
  getPayerActionUrlParams,
  PAYPAL_SDK_METHODS,
  PAYPAL_SDK_PARTNER_ATTRIBUTION_ID,
  shouldApplyGenericButtonVisibility,
} from '@odoo/addon-payment-paypal';

describe('payment_form.js', () => {
  test('SDK methods and URL parameters', () => {
    expect(PAYPAL_SDK_METHODS).toEqual(['venmo', 'paypal_paylater', 'card']);
    expect(buildPaypalSdkUrl({ clientId: 'cid', currencyCode: 'EUR', countryCode: 'US' })).toBe(
      'https://www.paypal.com/sdk/js?client-id=cid&components=buttons%2Ccard-fields%2Cpayment-fields%2Cfunding-eligibility&buyer-country=US&currency=EUR&enable-funding=paylater%2Cvenmo&intent=capture',
    );
  });

  test('method configuration', () => {
    expect(getMethodConfig('paypal_paylater')).toEqual({
      fundingSource: 'paylater',
      label: 'pay',
      color: 'gold',
    });
    expect(getMethodConfig('venmo')).toEqual({
      fundingSource: 'venmo',
      label: 'paypal',
      color: 'blue',
    });
    expect(getMethodConfig('paypal')).toBeNull();
  });

  test('inline form plan', () => {
    expect(getInlineFormPlan('bancontact')).toEqual({
      usesSdk: false,
      flow: null,
      hideInputs: false,
      showLoading: false,
      hideButtonContainer: true,
    });
    expect(getInlineFormPlan('venmo')).toEqual({
      usesSdk: true,
      flow: 'direct',
      hideInputs: true,
      showLoading: true,
      hideButtonContainer: false,
    });
    expect(getInlineFormPlan('card')).toEqual({
      usesSdk: true,
      flow: 'direct',
      hideInputs: false,
      showLoading: false,
      hideButtonContainer: true,
    });
  });

  test('payer action parameters', () => {
    expect(
      getPayerActionUrlParams('https://www.sandbox.paypal.com/payment/bancontact?token=O1'),
    ).toEqual({ token: 'O1' });
  });

  test('SDK attribution constant', () => {
    expect(PAYPAL_SDK_PARTNER_ATTRIBUTION_ID).toBe('ODOO_SP_DIRECT');
  });
});

describe('payment_button.js', () => {
  const ids = ['o_paypal_enabled_button_0', 'o_paypal_disabled_button_0'];

  test('enabling removes d-none from enabled buttons and adds it to disabled ones', () => {
    expect(getButtonVisibilityActions(ids, true)).toEqual([
      { id: 'o_paypal_enabled_button_0', action: 'remove' },
      { id: 'o_paypal_disabled_button_0', action: 'add' },
    ]);
    expect(getButtonVisibilityActions(ids, false)).toEqual([
      { id: 'o_paypal_enabled_button_0', action: 'add' },
      { id: 'o_paypal_disabled_button_0', action: 'remove' },
    ]);
  });

  test('generic hide/show only applies to non-PayPal buttons', () => {
    expect(shouldApplyGenericButtonVisibility(true)).toBe(false);
    expect(shouldApplyGenericButtonVisibility(false)).toBe(true);
  });
});
