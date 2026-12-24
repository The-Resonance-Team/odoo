import { describe, expect, test } from 'bun:test';

import {
  CANCEL_SNAIL_LETTER_EXCLUDED_STATES,
  cancelSnailLettersDomain,
  computeSnailmailError,
  searchSnailmailError,
  shouldCancelSnailNotifications,
  SNAILMAIL_FAILURE_TYPES,
  SNAILMAIL_MESSAGE_TYPE,
  SNAILMAIL_NOTIFICATION_TYPE,
} from '@odoo/addon-snailmail';

// Source: odoo-old/addons/snailmail/models/{mail_notification,mail_message,mail_thread}.py.
describe('mail.notification selections', () => {
  test('adds the snail notification type', () => {
    // mail_notification.py:9.
    expect(SNAILMAIL_NOTIFICATION_TYPE).toEqual({
      value: 'snail',
      label: 'Snailmail',
      onDelete: 'cascade',
    });
  });

  test('adds the snailmail message type with its ondelete fallback', () => {
    // mail_message.py:12-15.
    expect(SNAILMAIL_MESSAGE_TYPE).toEqual({
      value: 'snailmail',
      label: 'Snailmail',
      onDeleteFallback: ' comment',
    });
  });

  test('adds the snail failure types in source order', () => {
    // mail_notification.py:11-18.
    expect(SNAILMAIL_FAILURE_TYPES).toEqual([
      ['sn_credit', 'Snailmail Credit Error'],
      ['sn_trial', 'Snailmail Trial Error'],
      ['sn_price', 'Snailmail No Price Available'],
      ['sn_fields', 'Snailmail Missing Required Fields'],
      ['sn_format', 'Snailmail Format Error'],
      ['sn_error', 'Snailmail Unknown Error'],
      ['sn_undeliverable', 'Snailmail Undeliverable'],
    ]);
  });
});

describe('computeSnailmailError', () => {
  // mail_message.py:16-20.
  test('a snailmail message is in error when its first letter is', () => {
    expect(computeSnailmailError({ messageType: 'snailmail', firstLetterState: 'error' })).toBe(
      true,
    );
  });

  test('other types and states are not in error', () => {
    expect(computeSnailmailError({ messageType: 'snailmail', firstLetterState: 'sent' })).toBe(
      false,
    );
    expect(computeSnailmailError({ messageType: 'email', firstLetterState: 'error' })).toBe(false);
    expect(computeSnailmailError({ messageType: 'snailmail', firstLetterState: null })).toBe(false);
    expect(computeSnailmailError({ messageType: 'snailmail' })).toBe(false);
  });
});

describe('searchSnailmailError', () => {
  // mail_message.py:22-25.
  test('the in operator matches error letters of the current user', () => {
    expect(searchSnailmailError('in', 7)).toEqual([
      '&',
      ['letter_ids.state', '=', 'error'],
      ['letter_ids.user_id', '=', 7],
    ]);
  });

  test('another operator is not implemented', () => {
    expect(searchSnailmailError('=', 7)).toBeNull();
    expect(searchSnailmailError('not in', 7)).toBeNull();
  });
});

describe('mail.thread cancellation', () => {
  // mail_thread.py:11-25.
  test('keeps the letters not sent, cancelled or pending', () => {
    expect(CANCEL_SNAIL_LETTER_EXCLUDED_STATES).toEqual(['sent', 'canceled', 'pending']);
    expect(cancelSnailLettersDomain({ authorId: 4, model: 'res.partner' })).toEqual([
      ['state', 'not in', ['sent', 'canceled', 'pending']],
      ['user_id', '=', 4],
      ['model', '=', 'res.partner'],
    ]);
  });

  test('only the snail notification type cancels letters', () => {
    expect(shouldCancelSnailNotifications('snail')).toBe(true);
    expect(shouldCancelSnailNotifications('sms')).toBe(false);
    expect(shouldCancelSnailNotifications('email')).toBe(false);
  });
});
