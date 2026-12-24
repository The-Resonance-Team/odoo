import { describe, expect, test } from 'bun:test';

import {
  buildFailureViewAction,
  computeFailureBody,
  computeFailureIconSrc,
  computeFailureNotificationName,
  computeNotificationFailureMessage,
  computeNotificationIcon,
  computeNotificationStatusIcon,
  computeNotificationStatusIconClass,
  computeNotificationStatusTitle,
  SNAILMAIL_FAILURE_ICON_SRC,
} from '@odoo/addon-snailmail';

// Source: odoo-old/addons/snailmail/static/src.
describe('notification model patch', () => {
  // core/notification_model_patch.js:7-35.
  test('a snail notification uses the send icon', () => {
    expect(computeNotificationIcon('snail', 'mail')).toBe('send');
    expect(computeNotificationIcon('email', 'mail')).toBe('mail');
  });

  test('a snail status maps to its icon', () => {
    // The Odoo message tests exercise sent, canceled and ready.
    const cases = [
      ['process', 'local_shipping'],
      ['sent', 'check'],
      ['ready', 'schedule'],
      ['canceled', 'delete'],
      ['exception', 'priority_high'],
      [null, 'priority_high'],
    ] as const;
    for (const [notificationStatus, icon] of cases) {
      expect(
        computeNotificationStatusIcon({
          notificationType: 'snail',
          notificationStatus,
          fallback: 'x',
        }),
      ).toBe(icon);
    }
    expect(
      computeNotificationStatusIcon({
        notificationType: 'email',
        notificationStatus: 'sent',
        fallback: 'x',
      }),
    ).toBe('x');
  });

  test('the icon class is red for sent, ready and canceled, for any type', () => {
    for (const status of ['sent', 'ready', 'canceled']) {
      expect(computeNotificationStatusIconClass(status)).toBe('text-danger');
    }
    expect(computeNotificationStatusIconClass('process')).toBe('');
    expect(computeNotificationStatusIconClass('exception')).toBe('');
    expect(computeNotificationStatusIconClass(null)).toBe('');
  });

  test('snail failure types map to their messages', () => {
    // The Odoo message tests exercise price, credit, trial, format and fields.
    const cases = [
      ['sn_price', 'Country Not Supported'],
      ['sn_credit', 'Insufficient Credits'],
      ['sn_trial', 'No IAP Credits'],
      ['sn_format', 'Format Error'],
      ['sn_fields', 'Missing Required Fields'],
      ['sn_error', 'Unknown Error'],
      ['sn_undeliverable', 'Letter Undeliverable'],
    ] as const;
    for (const [failureType, message] of cases) {
      expect(computeNotificationFailureMessage(failureType, 'fallback')).toBe(message);
    }
    expect(computeNotificationFailureMessage('mail_bounce', 'fallback')).toBe('fallback');
    expect(computeNotificationFailureMessage(null, 'fallback')).toBe('fallback');
  });

  test('a snail status maps to its title', () => {
    // The Odoo message tests exercise Sent, Cancelled and Awaiting Dispatch.
    const cases = [
      ['process', 'Dispatched'],
      ['sent', 'Sent'],
      ['ready', 'Awaiting Dispatch'],
      ['canceled', 'Cancelled'],
      ['bounce', 'Bounced'],
      ['exception', 'Error'],
      [null, 'Error'],
    ] as const;
    for (const [notificationStatus, title] of cases) {
      expect(
        computeNotificationStatusTitle({
          notificationType: 'snail',
          notificationStatus,
          fallback: 'x',
        }),
      ).toBe(title);
    }
    expect(
      computeNotificationStatusTitle({
        notificationType: 'email',
        notificationStatus: 'sent',
        fallback: 'x',
      }),
    ).toBe('x');
  });
});

describe('failure model patch', () => {
  // core/failure_model_patch.js:6-23.
  test('a snail failure uses the snailmail icon', () => {
    expect(SNAILMAIL_FAILURE_ICON_SRC).toBe('/snailmail/static/img/snailmail_failure.png');
    expect(computeFailureIconSrc('snail', 'mail')).toBe(SNAILMAIL_FAILURE_ICON_SRC);
    expect(computeFailureIconSrc('email', 'mail')).toBe('mail');
  });

  test('one notification on a thread names the record', () => {
    // The messaging menu test expects this text.
    expect(
      computeFailureBody({
        failureType: 'snail',
        notificationCount: 1,
        lastMessageHasThread: true,
        threadDisplayName: 'Mitchell Admin',
        fallback: 'x',
      }),
    ).toBe('An error occurred when sending a letter with Snailmail on “Mitchell Admin”');
  });

  test('several notifications use the generic text', () => {
    // The grouped notification test expects this text.
    expect(
      computeFailureBody({
        failureType: 'snail',
        notificationCount: 2,
        lastMessageHasThread: true,
        threadDisplayName: 'Contact',
        fallback: 'x',
      }),
    ).toBe('An error occurred when sending a letter with Snailmail.');
  });

  test('no thread uses the generic text and other types fall back', () => {
    expect(
      computeFailureBody({
        failureType: 'snail',
        notificationCount: 1,
        lastMessageHasThread: false,
        fallback: 'x',
      }),
    ).toBe('An error occurred when sending a letter with Snailmail.');
    expect(
      computeFailureBody({
        failureType: 'email',
        notificationCount: 1,
        lastMessageHasThread: true,
        fallback: 'x',
      }),
    ).toBe('x');
  });
});

describe('messaging menu patch', () => {
  // messaging_menu/messaging_menu_patch.js:7-35.
  test('the failure notification is named after the model', () => {
    // The messaging menu test expects "Snailmail Failure: Contact".
    expect(
      computeFailureNotificationName({ failureType: 'snail', modelName: 'Contact', fallback: 'x' }),
    ).toBe('Snailmail Failure: Contact');
    expect(
      computeFailureNotificationName({
        failureType: 'email',
        modelName: 'Contact',
        fallback: 'Email Failure: Contact',
      }),
    ).toBe('Email Failure: Contact');
  });

  test('the failure view action matches the Odoo test expectations', () => {
    // The grouped notifications test checks every field.
    expect(buildFailureViewAction('res.partner')).toEqual({
      name: 'Snailmail Failures',
      type: 'ir.actions.act_window',
      viewMode: 'kanban,list,form',
      views: [
        [false, 'kanban'],
        [false, 'list'],
        [false, 'form'],
      ],
      target: 'current',
      resModel: 'res.partner',
      domain: [['message_ids.snailmail_error', '=', true]],
    });
  });
});
