import { describe, expect, test } from 'bun:test';

import { buildNoCreditEmailValues, collectCreatorEmails, shouldNotifyNoCredit } from '../index';

describe('_notify_no_more_credit (crm_iap_lead_helpers.py:9-30)', () => {
  test('notifies only until the config parameter is set', () => {
    expect(shouldNotifyNoCredit(false)).toBe(true);
    expect(shouldNotifyNoCredit(true)).toBe(false);
  });

  test('joins distinct creator emails in first-seen order', () => {
    const records = [{ createUid: 1n }, { createUid: 2n }, { createUid: 1n }, { createUid: null }];
    const users = [
      { id: 2n, email: 'two@example.com' },
      { id: 1n, email: 'one@example.com' },
      { id: 3n, email: 'three@example.com' },
    ];
    expect(collectCreatorEmails(records, users)).toEqual(['one@example.com', 'two@example.com']);
    expect(buildNoCreditEmailValues(records, users)).toEqual({
      email_to: 'one@example.com,two@example.com',
    });
  });

  test('skips unknown users and missing emails', () => {
    expect(
      buildNoCreditEmailValues([{ createUid: 9n }, { createUid: 1n }], [{ id: 1n, email: null }]),
    ).toEqual({ email_to: '' });
    expect(buildNoCreditEmailValues([], [])).toEqual({ email_to: '' });
  });
});
