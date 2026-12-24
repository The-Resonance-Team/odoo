import { describe, expect, test } from 'bun:test';

import {
  getSpecificProcessingValues,
  shouldForceRedirectFlow,
} from '@odoo/addon-payment-worldline';

describe('_get_specific_processing_values (payment_transaction.py)', () => {
  test('a failed token flow on 3-D Secure is reset to a redirect flow', () => {
    expect(
      getSpecificProcessingValues({
        providerCode: 'worldline',
        operation: 'online_token',
        state: 'error',
        stateMessage: 'AUTHORIZATION_REQUESTED',
      }),
    ).toEqual({
      write: { state: 'draft', operation: 'online_redirect' },
      values: { force_flow: 'redirect' },
    });
  });

  test('the status message only has to end with the status', () => {
    expect(
      getSpecificProcessingValues({
        providerCode: 'worldline',
        operation: 'online_token',
        state: 'error',
        stateMessage: 'Received invalid transaction status AUTHORIZATION_REQUESTED',
      }).values,
    ).toEqual({ force_flow: 'redirect' });
  });

  test('another provider, operation, state or message keeps the base flow', () => {
    const cases = [
      {
        providerCode: 'custom',
        operation: 'online_token',
        state: 'error',
        stateMessage: 'AUTHORIZATION_REQUESTED',
      },
      {
        providerCode: 'worldline',
        operation: 'online_redirect',
        state: 'error',
        stateMessage: 'AUTHORIZATION_REQUESTED',
      },
      {
        providerCode: 'worldline',
        operation: 'online_token',
        state: 'pending',
        stateMessage: 'AUTHORIZATION_REQUESTED',
      },
      {
        providerCode: 'worldline',
        operation: 'online_token',
        state: 'error',
        stateMessage: 'CAPTURED',
      },
    ];
    for (const input of cases) {
      expect(getSpecificProcessingValues(input)).toEqual({ write: null, values: null });
    }
  });
});

describe('_processTokenFlow (payment_form.js)', () => {
  test('a Worldline token flow is forced to redirect when the server says so', () => {
    expect(shouldForceRedirectFlow('worldline', { force_flow: 'redirect' })).toBe(true);
  });

  test('otherwise the token flow continues', () => {
    expect(shouldForceRedirectFlow('worldline', {})).toBe(false);
    expect(shouldForceRedirectFlow('worldline', { force_flow: 'token' })).toBe(false);
    expect(shouldForceRedirectFlow('worldline', { force_flow: null })).toBe(false);
    expect(shouldForceRedirectFlow('custom', { force_flow: 'redirect' })).toBe(false);
  });
});
