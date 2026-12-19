import { describe, expect, test } from 'bun:test';

import { computeMailServerValues, isGmailSetupEndAction } from '../index';

// Source: res_users.py:9-28.

describe('computeMailServerValues (res_users.py:14-22)', () => {
  test('Gmail overrides the SMTP host and authentication', () => {
    expect(computeMailServerValues('gmail', {})).toEqual({
      smtp_host: 'smtp.gmail.com',
      smtp_authentication: 'gmail',
    });
    expect(
      computeMailServerValues('gmail', {
        smtp_host: 'old',
        smtp_authentication: 'login',
        smtp_port: 25,
      }),
    ).toEqual({ smtp_host: 'smtp.gmail.com', smtp_authentication: 'gmail', smtp_port: 25 });
  });

  test('other types keep the base values', () => {
    expect(computeMailServerValues('other', { smtp_host: 'old' })).toEqual({ smtp_host: 'old' });
  });
});

describe('isGmailSetupEndAction (res_users.py:24-28)', () => {
  test('a Gmail SMTP server ends on the Gmail authorization URI', () => {
    expect(isGmailSetupEndAction('gmail')).toBe(true);
    expect(isGmailSetupEndAction('login')).toBe(false);
  });
});
