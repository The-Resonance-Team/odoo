import { describe, expect, test } from 'bun:test';

import { TOTP_RATE_LIMITS, isTotpRateLimited, totpRateLimitMessage } from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/models/res_users.py:24-27,120-138

describe('TOTP_RATE_LIMITS (res_users.py:24-27)', () => {
  test('five attempts per hour for both actions', () => {
    expect(TOTP_RATE_LIMITS).toEqual({
      send_email: { limit: 5, intervalSeconds: 3600 },
      code_check: { limit: 5, intervalSeconds: 3600 },
    });
  });
});

describe('isTotpRateLimited (res_users.py:131-138)', () => {
  test('the block starts at the limit', () => {
    expect(isTotpRateLimited('code_check', 4)).toBe(false);
    expect(isTotpRateLimited('code_check', 5)).toBe(true);
    expect(isTotpRateLimited('code_check', 6)).toBe(true);
    expect(isTotpRateLimited('send_email', 4)).toBe(false);
    expect(isTotpRateLimited('send_email', 5)).toBe(true);
  });
});

describe('totpRateLimitMessage (res_users.py:133-138)', () => {
  test('each action has its AccessDenied description', () => {
    expect(totpRateLimitMessage('send_email')).toBe(
      'You reached the limit of authentication mails sent for your account, please try again later.',
    );
    expect(totpRateLimitMessage('code_check')).toBe(
      'You reached the limit of code verifications for your account, please try again later.',
    );
  });
});
