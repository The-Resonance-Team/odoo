import { describe, expect, test } from 'bun:test';

import {
  E_INVOO_AUTHENTICATION_ERROR_MESSAGE,
  E_INVOO_REQUEST_ERROR_MESSAGE,
  EInvooAuthenticationError,
  EInvooRequestError,
} from '@odoo/addon-l10n-gr-edi-e-invoo-bridge';

describe('EInvooRequestError', () => {
  test('uses the default message when none is given', () => {
    expect(new EInvooRequestError().message).toBe(E_INVOO_REQUEST_ERROR_MESSAGE);
    expect(new EInvooRequestError(null).message).toBe(E_INVOO_REQUEST_ERROR_MESSAGE);
    expect(new EInvooRequestError('').message).toBe(E_INVOO_REQUEST_ERROR_MESSAGE);
  });

  test('keeps a given message', () => {
    expect(new EInvooRequestError('custom').message).toBe('custom');
  });
});

describe('EInvooAuthenticationError', () => {
  test('is a request error with the invalid-token message', () => {
    const error = new EInvooAuthenticationError();
    expect(error.message).toBe(E_INVOO_AUTHENTICATION_ERROR_MESSAGE);
    expect(error).toBeInstanceOf(EInvooRequestError);
    expect(error.kind).toBe('authentication');
    expect(new EInvooRequestError().kind).toBe('request');
  });
});
