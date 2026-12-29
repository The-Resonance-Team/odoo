import { describe, expect, test } from 'bun:test';

import {
  extractTokenValues,
  findRedirectCustomerUrl,
  isTokenActivationEvent,
  needsPaymentTokenFetch,
  planPendingAuthentication,
  resolveFetchedAuthenticationUrl,
} from '../index';

// Ported expectations of odoo-old/addons/payment_xendit/tests/test_payment_transaction.py
// (tokenization and pending-3DS cases).

const REQUIRES_ACTION = {
  payment_request_id: 'pr-64a8d9c614802d6c402cd82d',
  reference_id: 'tx1',
  type: 'PAY',
  status: 'REQUIRES_ACTION',
  currency: 'IDR',
  request_amount: 11100,
  actions: [
    {
      type: 'REDIRECT_CUSTOMER',
      descriptor: 'WEB_URL',
      value: 'https://redirect.xendit.co/v3/payment_requests/64a8d9c6/pre_checkout',
    },
  ],
};

const SUCCEEDED = {
  payment_request_id: 'pr-64a8d9c614802d6c402cd82d',
  reference_id: 'tx1',
  type: 'PAY',
  status: 'SUCCEEDED',
  currency: 'IDR',
  request_amount: 11100,
  payment_token_id: 'pt-6275md8ac5f00da60017cdc669',
  channel_code: 'CARDS',
};

describe('token activation and token values', () => {
  test('detects the activation event', () => {
    expect(isTokenActivationEvent({ event: 'payment_token.activation' })).toBe(true);
    expect(isTokenActivationEvent({ event: 'payment_session.completed' })).toBe(false);
    expect(isTokenActivationEvent({})).toBe(false);
  });

  // test_tokenize_fetches_masked_card_number
  test('fetches the token when card details are missing', () => {
    const paymentRequestData = { ...SUCCEEDED };
    expect(needsPaymentTokenFetch(paymentRequestData)).toBe(true);
    expect(
      extractTokenValues(paymentRequestData, {
        payment_token_id: 'pt-6275md8ac5f00da60017cdc669',
        channel_properties: {
          card_details: { masked_card_number: '520000XXXXXX2151' },
        },
      }),
    ).toEqual({ paymentDetails: '2151', providerRef: 'pt-6275md8ac5f00da60017cdc669' });
  });

  // test_tokenize_skips_get_with_inline_card_details
  test('uses inline card details without a fetch', () => {
    const activationData = {
      payment_token_id: 'pt-6275md8ac5f00da60017cdc669',
      channel_code: 'CARDS',
      channel_properties: {
        card_details: { masked_card_number: '400000XXXXXX1000' },
      },
    };
    expect(needsPaymentTokenFetch(activationData)).toBe(false);
    expect(extractTokenValues(activationData)).toEqual({
      paymentDetails: '1000',
      providerRef: 'pt-6275md8ac5f00da60017cdc669',
    });
  });

  test('returns null without a token id and masks a missing card number', () => {
    expect(extractTokenValues({ channel_code: 'CARDS' })).toBeNull();
    expect(
      extractTokenValues({ payment_token_id: 'pt-1', channel_properties: { card_details: {} } }),
    ).toEqual({ paymentDetails: '****', providerRef: 'pt-1' });
  });
});

describe('pending authentication planning', () => {
  const token = 'pt-abc123';

  // test_get_pending_authentication_url_when_requires_action
  test('returns the redirect URL recorded with the charge', () => {
    expect(
      planPendingAuthentication({
        state: 'pending',
        tokenProviderRef: token,
        paymentDataPayload: REQUIRES_ACTION,
      }),
    ).toEqual({ kind: 'redirect', url: REQUIRES_ACTION.actions[0]?.value });
  });

  // test_get_pending_authentication_url_when_not_pending
  test('does nothing when the transaction is not pending', () => {
    expect(
      planPendingAuthentication({
        state: 'done',
        tokenProviderRef: token,
        paymentDataPayload: REQUIRES_ACTION,
      }),
    ).toEqual({ kind: 'none' });
  });

  // test_get_pending_authentication_url_returns_none_for_legacy_token
  test('does nothing for a legacy token', () => {
    expect(
      planPendingAuthentication({
        state: 'pending',
        tokenProviderRef: 'legacy-token-123',
        paymentDataPayload: REQUIRES_ACTION,
      }),
    ).toEqual({ kind: 'none' });
  });

  // test_get_pending_authentication_url_fetches_actions_missing_from_response
  test('asks to fetch when the recorded response has no actions', () => {
    const withoutActions = { ...REQUIRES_ACTION, actions: undefined };
    expect(
      planPendingAuthentication({
        state: 'pending',
        tokenProviderRef: token,
        paymentDataPayload: withoutActions,
      }),
    ).toEqual({ kind: 'fetch', paymentRequestId: 'pr-64a8d9c614802d6c402cd82d' });
    expect(resolveFetchedAuthenticationUrl(REQUIRES_ACTION)).toBe(
      REQUIRES_ACTION.actions[0]?.value,
    );
  });

  test('falls back to the provider reference for the fetch', () => {
    expect(
      planPendingAuthentication({
        state: 'pending',
        tokenProviderRef: token,
        paymentDataPayload: { status: 'REQUIRES_ACTION' },
        providerReference: 'pr-1',
      }),
    ).toEqual({ kind: 'fetch', paymentRequestId: 'pr-1' });
  });

  // test_get_pending_authentication_url_when_status_not_requires_action
  test('ignores a fetched payment request that is no longer requires_action', () => {
    expect(resolveFetchedAuthenticationUrl(SUCCEEDED)).toBeNull();
  });

  test('an explicit null status does not take the REQUIRES_ACTION default', () => {
    expect(
      planPendingAuthentication({
        state: 'pending',
        tokenProviderRef: token,
        paymentDataPayload: { status: null, actions: REQUIRES_ACTION.actions },
      }),
    ).toEqual({ kind: 'none' });
  });

  test('does nothing without a payment request to fetch', () => {
    expect(
      planPendingAuthentication({
        state: 'pending',
        tokenProviderRef: token,
        paymentDataPayload: { status: 'REQUIRES_ACTION' },
      }),
    ).toEqual({ kind: 'none' });
  });

  test('finds the REDIRECT_CUSTOMER action only', () => {
    expect(
      findRedirectCustomerUrl([
        { type: 'DISPLAY_QR', value: 'qr' },
        { type: 'REDIRECT_CUSTOMER', value: 'https://redirect' },
      ]),
    ).toBe('https://redirect');
    expect(findRedirectCustomerUrl([{ type: 'DISPLAY_QR', value: 'qr' }])).toBeNull();
    expect(findRedirectCustomerUrl([])).toBeNull();
  });
});
