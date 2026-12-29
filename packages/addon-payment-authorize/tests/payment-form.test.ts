import { describe, expect, test } from 'bun:test';

import {
  ACCEPT_JS_URLS,
  BANK_INLINE_INPUTS,
  CARD_INLINE_INPUTS,
  acceptDispatchData,
  acceptJsUrl,
  acceptPaymentDetails,
  formatAcceptJsErrors,
  inlineFormInputNames,
  planAcceptResponse,
  planInlineForm,
  requiresInlineValidation,
} from '../index';

// Odoo 20 source:
//   odoo-old/addons/payment_authorize/static/src/interactions/payment_form.js
//   odoo-old/addons/payment_authorize/controllers/main.py (payment route)

describe('acceptJsUrl', () => {
  test('the SDK URL depends on the provider mode', () => {
    expect(acceptJsUrl(true)).toBe('https://js.authorize.net/v1/Accept.js');
    expect(acceptJsUrl(false)).toBe('https://jstest.authorize.net/v1/Accept.js');
    expect(acceptJsUrl(false)).toBe(ACCEPT_JS_URLS.test);
  });
});

describe('planInlineForm', () => {
  test('a token flow shows no form', () => {
    expect(planInlineForm({ flow: 'token', cached: false })).toEqual({
      flow: 'token',
      loadSdk: false,
      reloadSdk: false,
      extractValues: false,
    });
  });

  test('cached values keep the direct flow and only reload the SDK', () => {
    expect(planInlineForm({ flow: 'direct', cached: true })).toEqual({
      flow: 'direct',
      loadSdk: true,
      reloadSdk: true,
      extractValues: false,
    });
  });

  test('a fresh form is extracted and the SDK loaded', () => {
    expect(planInlineForm({ flow: 'direct', cached: false })).toEqual({
      flow: 'direct',
      loadSdk: true,
      reloadSdk: false,
      extractValues: true,
    });
  });
});

describe('requiresInlineValidation', () => {
  test('only a non-token Authorize payment validates the inline inputs', () => {
    expect(requiresInlineValidation('authorize', 'direct')).toBe(true);
    expect(requiresInlineValidation('authorize', 'token')).toBe(false);
    expect(requiresInlineValidation('stripe', 'direct')).toBe(false);
  });
});

describe('inlineFormInputNames', () => {
  test('card payments read the card inputs', () => {
    expect(inlineFormInputNames('card')).toEqual(['card', 'month', 'year', 'code']);
    expect([...CARD_INLINE_INPUTS]).toEqual(['card', 'month', 'year', 'code']);
  });

  test('other payments read the bank inputs', () => {
    expect(inlineFormInputNames('ach_direct_debit')).toEqual([
      'accountName',
      'accountNumber',
      'abaNumber',
      'accountType',
    ]);
    expect([...BANK_INLINE_INPUTS]).toHaveLength(4);
  });
});

describe('acceptPaymentDetails', () => {
  test('card data removes the spaces of the card number', () => {
    expect(
      acceptPaymentDetails('card', {
        card: '4111 1111 1111 1111',
        month: '12',
        year: '2030',
        code: '123',
      }),
    ).toEqual({
      cardData: { cardNumber: '4111111111111111', month: '12', year: '2030', cardCode: '123' },
    });
  });

  test('bank data caps the account name at 22 characters', () => {
    const details = acceptPaymentDetails('ach_direct_debit', {
      accountName: 'A'.repeat(30),
      accountNumber: '123456',
      abaNumber: '121122676',
      accountType: 'checking',
    });
    expect(details).toEqual({
      bankData: {
        nameOnAccount: 'A'.repeat(22),
        accountNumber: '123456',
        routingNumber: '121122676',
        accountType: 'checking',
      },
    });
  });
});

describe('acceptDispatchData', () => {
  test('the secure payload carries the auth and the payment details', () => {
    expect(
      acceptDispatchData({ loginId: 'login', clientKey: 'client' }, 'card', {
        card: '4111 1111 1111 1111',
        month: '12',
        year: '2030',
        code: '123',
      }),
    ).toEqual({
      authData: { apiLoginID: 'login', clientKey: 'client' },
      cardData: {
        cardNumber: '4111111111111111',
        month: '12',
        year: '2030',
        cardCode: '123',
      },
    });
  });
});

describe('formatAcceptJsErrors', () => {
  test('one line per message with its code', () => {
    expect(
      formatAcceptJsErrors([
        { code: 'E1', text: 'Bad card' },
        { code: 'E2', text: 'Bad date' },
      ]),
    ).toBe('E1: Bad card\nE2: Bad date\n');
  });
});

describe('planAcceptResponse', () => {
  const processingValues = { reference: 'INV/1', partnerId: 9, accessToken: 'token' };

  test('an Accept.js error becomes a dialog plan', () => {
    expect(
      planAcceptResponse(
        { messages: { resultCode: 'Error', message: [{ code: 'E1', text: 'Bad card' }] } },
        processingValues,
      ),
    ).toEqual({
      action: 'error',
      title: 'Payment processing failed',
      message: 'E1: Bad card\n',
    });
  });

  test('a success sends the opaque data and the processing values', () => {
    expect(planAcceptResponse({ opaqueData: { dataValue: 'abc' } }, processingValues)).toEqual({
      action: 'payment',
      route: '/payment/authorize/payment',
      payload: {
        reference: 'INV/1',
        partner_id: 9,
        opaque_data: { dataValue: 'abc' },
        access_token: 'token',
      },
    });
  });
});
