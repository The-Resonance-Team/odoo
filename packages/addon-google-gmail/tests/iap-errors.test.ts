import { describe, expect, test } from 'bun:test';

import { IAP_ERROR_MESSAGES, getIapErrorMessage } from '../index';

// Source: tools.py:1-6.

describe('getIapErrorMessage', () => {
  test('maps the known IAP errors', () => {
    expect(getIapErrorMessage('not_configured')).toBe('Something went wrong. Try again later');
    expect(getIapErrorMessage('no_subscription')).toBe("You don't have an active subscription");
    expect(IAP_ERROR_MESSAGES.not_configured).toBe('Something went wrong. Try again later');
  });

  test('returns an unknown error unchanged', () => {
    expect(getIapErrorMessage('other_error')).toBe('other_error');
  });
});
