import { describe, expect, test } from 'bun:test';

import { computeHasSmsError, searchHasSmsError } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_message.py
// _compute_has_sms_error:18-24, _search_has_sms_error:26-32. The addon ships no
// test for these fields; cases are derived from the source.

describe('computeHasSmsError (mail_message.py:18-24)', () => {
  const notifications = [
    { notificationType: 'sms', mailMessageId: 10n, notificationStatus: 'exception' },
    { notificationType: 'sms', mailMessageId: 11n, notificationStatus: 'sent' },
    { notificationType: 'email', mailMessageId: 12n, notificationStatus: 'exception' },
    { notificationType: 'sms', mailMessageId: 13n, notificationStatus: 'exception' },
    { notificationType: 'sms', mailMessageId: 99n, notificationStatus: 'exception' },
  ];

  test('flags the messages with an exception SMS notification', () => {
    expect([...computeHasSmsError([10n, 11n, 12n, 13n], notifications)]).toEqual([10n, 13n]);
  });

  test('a sent SMS notification is not an error', () => {
    expect(computeHasSmsError([11n], notifications).size).toBe(0);
  });

  test('an exception email notification is not an SMS error', () => {
    expect(computeHasSmsError([12n], notifications).size).toBe(0);
  });

  test('notifications of messages outside the recordset are ignored', () => {
    expect(computeHasSmsError([10n], notifications).has(99n)).toBe(false);
  });

  test('no notifications flags nothing', () => {
    expect(computeHasSmsError([10n, 11n], []).size).toBe(0);
  });
});

describe('searchHasSmsError (mail_message.py:26-32)', () => {
  test("the 'in' operator builds the any-notification domain", () => {
    expect(searchHasSmsError('in')).toEqual([
      [
        'notification_ids',
        'any',
        [
          ['notification_status', '=', 'exception'],
          ['notification_type', '=', 'sms'],
        ],
      ],
    ]);
  });

  test("'not in' is NotImplemented", () => {
    expect(searchHasSmsError('not in')).toBeNull();
  });

  test("'=' is NotImplemented", () => {
    expect(searchHasSmsError('=')).toBeNull();
  });
});
