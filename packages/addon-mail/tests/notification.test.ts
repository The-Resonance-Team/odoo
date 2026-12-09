import { describe, expect, test } from 'bun:test';

import { computeHasError, computeNeedaction } from '../index';
import type { MessageNotification } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:385-393
// (_compute_needaction) and :402-407 (_compute_has_error).

const notification = (values: Partial<MessageNotification> = {}): MessageNotification => ({
  partnerId: 7,
  isRead: false,
  status: 'sent',
  ...values,
});

describe('computeNeedaction', () => {
  test('an unread notification for the partner needs action', () => {
    expect(computeNeedaction([notification()], 7)).toBe(true);
  });

  test('a read notification does not need action', () => {
    expect(computeNeedaction([notification({ isRead: true })], 7)).toBe(false);
  });

  test('a notification for another partner does not need action', () => {
    expect(computeNeedaction([notification({ partnerId: 8 })], 7)).toBe(false);
  });

  test('one unread notification among read ones needs action', () => {
    expect(
      computeNeedaction(
        [notification({ isRead: true }), notification({ partnerId: 8 }), notification()],
        7,
      ),
    ).toBe(true);
  });

  test('no notifications means no need action', () => {
    expect(computeNeedaction([], 7)).toBe(false);
  });
});

describe('computeHasError', () => {
  test('a bounced notification is an error', () => {
    expect(computeHasError([notification({ status: 'bounce' })])).toBe(true);
  });

  test('an exception notification is an error', () => {
    expect(computeHasError([notification({ status: 'exception' })])).toBe(true);
  });

  test('sent, ready and canceled are not errors', () => {
    for (const status of ['sent', 'ready', 'canceled'] as const) {
      expect(computeHasError([notification({ status })])).toBe(false);
    }
  });

  test('a missing status is not an error', () => {
    expect(computeHasError([notification({ status: null })])).toBe(false);
  });

  test('no notifications means no error', () => {
    expect(computeHasError([])).toBe(false);
  });
});
