import { describe, expect, test } from 'bun:test';

import { computeMailServerValues, isOutlookSetupEndAction } from '../index';

// Source: res_users.py:14-29.

describe('computeMailServerValues (res_users.py:14-23)', () => {
  test('Outlook overrides the SMTP host and authentication', () => {
    expect(computeMailServerValues('outlook', {})).toEqual({
      smtp_host: 'smtp-mail.outlook.com',
      smtp_authentication: 'outlook',
    });
    expect(
      computeMailServerValues('outlook', {
        smtp_host: 'old',
        smtp_authentication: 'login',
        smtp_port: 25,
      }),
    ).toEqual({
      smtp_host: 'smtp-mail.outlook.com',
      smtp_authentication: 'outlook',
      smtp_port: 25,
    });
  });

  test('other types keep the base values', () => {
    expect(computeMailServerValues('other', { smtp_host: 'old' })).toEqual({ smtp_host: 'old' });
  });
});

describe('isOutlookSetupEndAction (res_users.py:24-29)', () => {
  test('an Outlook SMTP server ends on the Outlook authorization URI', () => {
    expect(isOutlookSetupEndAction('outlook')).toBe(true);
    expect(isOutlookSetupEndAction('login')).toBe(false);
  });
});
