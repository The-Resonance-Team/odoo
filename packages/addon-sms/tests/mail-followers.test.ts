import { describe, expect, test } from 'bun:test';

import { computeSmsRecipientData } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_followers.py
// _get_recipient_data:10-29. The addon ships no SMS-specific test for it; the
// cases are derived from the source and from the _get_recipient_data tests in
// odoo-old/addons/test_mail/tests/test_mail_followers.py:720-899.

interface Recipient {
  notif: string;
  name: string;
}

function recipients(
  entries: readonly (readonly [bigint, readonly (readonly [bigint, string])[]])[],
): Map<bigint, Map<bigint, Recipient>> {
  return new Map(
    entries.map(([recordId, rows]) => [
      recordId,
      new Map(rows.map(([partnerId, name]) => [partnerId, { notif: 'email', name }])),
    ]),
  );
}

describe('computeSmsRecipientData (mail_followers.py:10-29)', () => {
  test('a non-SMS message type leaves the recipients unchanged', () => {
    const result = computeSmsRecipientData({
      recipientsData: recipients([[1n, [[10n, 'A']]]]),
      messageType: 'comment',
      pids: [10n],
      records: [{ id: 1n, partnerIds: [10n] }],
    });
    expect(result.get(1n)?.get(10n)?.notif).toBe('email');
  });

  test('without pids and records the recipients are unchanged', () => {
    const result = computeSmsRecipientData({
      recipientsData: recipients([[1n, [[10n, 'A']]]]),
      messageType: 'sms',
      pids: null,
      records: [],
    });
    expect(result.get(1n)?.get(10n)?.notif).toBe('email');
  });

  test('without pids, the record partner ids are marked', () => {
    const result = computeSmsRecipientData({
      recipientsData: recipients([
        [
          1n,
          [
            [10n, 'A'],
            [11n, 'B'],
          ],
        ],
        [2n, [[10n, 'C']]],
      ]),
      messageType: 'sms',
      pids: null,
      records: [
        { id: 1n, partnerIds: [10n] },
        { id: 2n, partnerIds: [11n] },
      ],
    });
    expect(result.get(1n)?.get(10n)?.notif).toBe('sms');
    expect(result.get(1n)?.get(11n)?.notif).toBe('email');
    expect(result.get(2n)?.get(10n)?.notif).toBe('email');
  });

  test('with pids and records, pids apply to every record', () => {
    const result = computeSmsRecipientData({
      recipientsData: recipients([
        [
          1n,
          [
            [10n, 'A'],
            [11n, 'B'],
          ],
        ],
        [2n, [[10n, 'C']]],
      ]),
      messageType: 'sms',
      pids: [10n],
      records: [
        { id: 1n, partnerIds: [] },
        { id: 2n, partnerIds: [] },
      ],
    });
    expect(result.get(1n)?.get(10n)?.notif).toBe('sms');
    expect(result.get(1n)?.get(11n)?.notif).toBe('email');
    expect(result.get(2n)?.get(10n)?.notif).toBe('sms');
  });

  test('pids without records use the single key 0', () => {
    const result = computeSmsRecipientData({
      recipientsData: recipients([[0n, [[10n, 'A']]]]),
      messageType: 'sms',
      pids: [10n],
      records: [],
    });
    expect(result.get(0n)?.get(10n)?.notif).toBe('sms');
  });

  test('an empty pids array with records means key 0 with no partners', () => {
    const result = computeSmsRecipientData({
      recipientsData: recipients([[0n, [[10n, 'A']]]]),
      messageType: 'sms',
      pids: [],
      records: [{ id: 1n, partnerIds: [10n] }],
    });
    expect(result.get(0n)?.get(10n)?.notif).toBe('email');
  });

  test('the returned structure is a copy and keeps the other fields', () => {
    const input = recipients([[1n, [[10n, 'A']]]]);
    const result = computeSmsRecipientData({
      recipientsData: input,
      messageType: 'sms',
      pids: null,
      records: [{ id: 1n, partnerIds: [10n] }],
    });
    expect(result).not.toBe(input);
    expect(result.get(1n)).not.toBe(input.get(1n));
    expect(result.get(1n)?.get(10n)).toEqual({ notif: 'sms', name: 'A' });
    expect(input.get(1n)?.get(10n)?.notif).toBe('email');
  });
});
