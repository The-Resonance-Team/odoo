import { describe, expect, test } from 'bun:test';

import {
  buildAddPaymentMethodAction,
  buildResetValues,
  buildViewPaymentTokensAction,
  buildViewPaymentTransactionsAction,
  checkCompanyChange,
  checkProviderDeletable,
  computeAvailableCurrencyIds,
  defaultFeatureSupport,
  findMissingRequiredProviderFields,
  getCode,
  getDefaultPaymentMethodCodes,
  getPaymentMethodsFromCode,
  getProviderDomain,
  getRemovalValues,
  onchangeIsLiveToggleIsPublished,
  selectDefaultPaymentMethodsToActivate,
  shouldKeepPostProcessingCronActive,
  warnBeforeDisablingProviderTokens,
} from '../index';

describe('payment.provider computes and onchanges', () => {
  test('feature support fields start empty', () => {
    expect(defaultFeatureSupport()).toEqual({
      supportExpressCheckout: null,
      supportManualCapture: null,
      supportRefund: 'none',
      supportTokenization: null,
    });
  });

  test('live mode drives publication', () => {
    expect(onchangeIsLiveToggleIsPublished(true)).toBe(true);
    expect(onchangeIsLiveToggleIsPublished(false)).toBe(false);
  });

  test('token warning only when tokens exist', () => {
    expect(warnBeforeDisablingProviderTokens(0)).toBeNull();
    expect(warnBeforeDisablingProviderTokens(3)?.message).toContain('3 tokens');
  });

  test('changing company is blocked by existing transactions', () => {
    expect(
      checkCompanyChange({ originCompanyId: 1, companyId: 1, hasTransactions: true }),
    ).toBeNull();
    expect(
      checkCompanyChange({ originCompanyId: 1, companyId: 2, hasTransactions: false }),
    ).toBeNull();
    expect(
      checkCompanyChange({ originCompanyId: 1, companyId: 2, hasTransactions: true }),
    ).toContain('cannot change the company');
  });

  test('required-if-provider fields are checked on live providers only', () => {
    const fields = [
      { name: 'stripe_secret_key', description: 'Secret Key', requiredForProviderCode: 'stripe' },
    ];
    expect(
      findMissingRequiredProviderFields([{ code: 'stripe', isLive: true, values: {} }], fields),
    ).toEqual(['Secret Key']);
    expect(
      findMissingRequiredProviderFields([{ code: 'stripe', isLive: false, values: {} }], fields),
    ).toEqual([]);
    expect(
      findMissingRequiredProviderFields(
        [{ code: 'stripe', isLive: true, values: { stripe_secret_key: 'sk' } }],
        fields,
      ),
    ).toEqual([]);
    expect(
      findMissingRequiredProviderFields([{ code: 'none', isLive: true, values: {} }], fields),
    ).toEqual([]);
  });
});

describe('payment.provider default payment method activation', () => {
  const primary = (id: number, code: string, support: 'none' | 'full_only' | 'partial') => ({
    id,
    code,
    primaryPaymentMethodId: null as number | null,
    supportManualCapture: support,
  });

  test('only compatible defaults are activated', () => {
    const card = primary(1, 'card', 'partial');
    const paypal = primary(2, 'paypal', 'none');
    expect(
      selectDefaultPaymentMethodsToActivate(
        [card, paypal],
        [card, paypal],
        new Set(['card', 'paypal']),
        true,
      ).map((pm) => pm.id),
    ).toEqual([1]);
  });

  test('without manual capture every default is activated', () => {
    const card = primary(1, 'card', 'partial');
    const paypal = primary(2, 'paypal', 'none');
    expect(
      selectDefaultPaymentMethodsToActivate(
        [card, paypal],
        [card, paypal],
        new Set(['card', 'paypal']),
        false,
      ).map((pm) => pm.id),
    ).toEqual([1, 2]);
  });

  test('brands of activated methods are included', () => {
    const card = primary(1, 'card', 'full_only');
    const visa = { ...primary(3, 'visa', 'full_only'), primaryPaymentMethodId: 1 };
    const mastercard = { ...primary(4, 'mastercard', 'full_only'), primaryPaymentMethodId: 1 };
    expect(
      selectDefaultPaymentMethodsToActivate(
        [card],
        [card, visa, mastercard],
        new Set(['card']),
        false,
      ).map((pm) => pm.id),
    ).toEqual([1, 3, 4]);
  });

  test('no default codes activates nothing', () => {
    expect(
      selectDefaultPaymentMethodsToActivate(
        [primary(1, 'card', 'partial')],
        [],
        getDefaultPaymentMethodCodes(),
        false,
      ),
    ).toEqual([]);
  });
});

describe('payment.provider helpers', () => {
  test('available currencies are only stored when restricted', () => {
    expect(computeAvailableCurrencyIds([1, 2], [1, 2, 3])).toEqual([1, 2]);
    expect(computeAvailableCurrencyIds([1, 2], [1, 2])).toBeNull();
    expect(computeAvailableCurrencyIds([], [1, 2])).toEqual([]);
  });

  test('provider domain and removal values', () => {
    expect(getProviderDomain('stripe')).toEqual([['code', '=', 'stripe']]);
    expect(getRemovalValues()).toEqual({
      code: 'none',
      isLive: false,
      isPublished: false,
      redirectFormViewId: null,
      inlineFormViewId: null,
      tokenInlineFormViewId: null,
      expressCheckoutFormViewId: null,
    });
    expect(getCode({ code: 'stripe' })).toBe('stripe');
  });

  test('payment method codes resolve through the inverted mapping', () => {
    const pms = [{ code: 'card' }, { code: 'visa' }];
    expect(getPaymentMethodsFromCode(pms, 'cc', { card: 'cc' })).toEqual([{ code: 'card' }]);
    expect(getPaymentMethodsFromCode(pms, 'visa')).toEqual([{ code: 'visa' }]);
    expect(getPaymentMethodsFromCode(pms, 'card', { card: 'cc' })).toEqual([{ code: 'card' }]);
  });

  test('window actions keep their Odoo shape', () => {
    expect(buildAddPaymentMethodAction(7)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'payment.method',
      view_mode: 'form',
      context: { default_provider_id: 7, default_sequence: 1, default_active: true },
      target: 'new',
    });
    expect(buildViewPaymentTransactionsAction(7)).toMatchObject({
      res_model: 'payment.transaction',
      context: { create: false, search_default_provider_id: 7 },
    });
    expect(buildViewPaymentTokensAction([1, 2])).toMatchObject({
      res_model: 'payment.token',
      domain: [['id', 'in', [1, 2]]],
    });
  });

  test('master data providers cannot be deleted', () => {
    expect(checkProviderDeletable('Stripe', 'payment.payment_provider_stripe')).toContain('Stripe');
    expect(checkProviderDeletable('Stripe', '__export__1')).toBeNull();
    expect(checkProviderDeletable('Stripe', null)).toBeNull();
  });

  test('reset values unpublish the provider', () => {
    expect(buildResetValues({ stripeSecretKey: false })).toEqual({
      isPublished: false,
      stripeSecretKey: false,
    });
  });

  test('the post-processing cron follows installed providers', () => {
    expect(shouldKeepPostProcessingCronActive([{ moduleState: 'installed' }])).toBe(true);
    expect(shouldKeepPostProcessingCronActive([{ moduleState: 'to install' }])).toBe(true);
    expect(shouldKeepPostProcessingCronActive([{ moduleState: null }])).toBe(true);
    expect(shouldKeepPostProcessingCronActive([{ moduleState: 'uninstalled' }])).toBe(false);
    expect(shouldKeepPostProcessingCronActive([])).toBe(false);
  });
});
