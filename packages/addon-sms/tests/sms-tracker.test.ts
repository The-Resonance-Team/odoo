import { describe, expect, test } from 'bun:test';

import {
  getIgnoredNotificationStatuses,
  planNotificationUpdate,
  planProviderErrorUpdate,
  planSmsTrackerStateUpdate,
  planSmsWriteFromState,
  SMS_BOUNCE_DELIVERY_ERRORS,
  SMS_DELIVERY_ERRORS,
  SMS_STATE_TO_NOTIFICATION_STATUS,
  smsStateToNotificationStatus,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/sms_tracker.py:22-99 and the
// sms.sms delivery error sets (sms_sms.py:33-39).
// Odoo tests: addons/sms/tests/test_sms_composer.py exercises only the
// pending and sent notification paths
// (test_message_post_sms_vs_notification :19-47,
// test_sms_composer_schedule_action :106-145) through
// common.py assertSMSNotification :224-314. The other states derive from the
// source.

describe('SMS_STATE_TO_NOTIFICATION_STATUS (sms_tracker.py:22-31)', () => {
  test('maps every sms.sms state', () => {
    expect(SMS_STATE_TO_NOTIFICATION_STATUS).toEqual({
      canceled: 'canceled',
      process: 'process',
      error: 'exception',
      outgoing: 'ready',
      sent: 'sent',
      pending: 'pending',
    });
    expect(smsStateToNotificationStatus('error')).toBe('exception');
  });
});

describe('planProviderErrorUpdate (_action_update_from_provider_error, :41-56)', () => {
  test('a bounce delivery error becomes bounce', () => {
    expect(planProviderErrorUpdate('invalid_destination')).toEqual({
      errorStatus: 'bounce',
      failureType: 'sms_invalid_destination',
      failureReason: null,
      notificationStatus: 'bounce',
    });
  });

  test('a non-bounce delivery error becomes exception', () => {
    expect(planProviderErrorUpdate('expired', 'carrier rejected')).toEqual({
      errorStatus: null,
      failureType: 'sms_expired',
      failureReason: 'carrier rejected',
      notificationStatus: 'exception',
    });
  });

  test('an unknown provider error becomes unknown and keeps the provider error as reason', () => {
    expect(planProviderErrorUpdate('server_error')).toEqual({
      errorStatus: null,
      failureType: 'unknown',
      failureReason: 'server_error',
      notificationStatus: 'exception',
    });
  });

  test('an unknown provider error keeps an explicit reason', () => {
    expect(planProviderErrorUpdate('server_error', 'gateway down').failureReason).toBe(
      'gateway down',
    );
  });

  test('an empty reason falls back to the provider error, as Python "or" does', () => {
    expect(planProviderErrorUpdate('server_error', '').failureReason).toBe('server_error');
  });

  test('the delivery error sets come from sms.sms', () => {
    expect([...SMS_BOUNCE_DELIVERY_ERRORS]).toEqual([
      'sms_invalid_destination',
      'sms_not_allowed',
      'sms_rejected',
    ]);
    expect([...SMS_DELIVERY_ERRORS].sort()).toEqual([
      'sms_expired',
      'sms_invalid_destination',
      'sms_not_allowed',
      'sms_not_delivered',
      'sms_rejected',
    ]);
  });
});

describe('planSmsWriteFromState (_update_sms_sms, :63-75)', () => {
  test('a sent state writes the matching SMS records', () => {
    expect(planSmsWriteFromState('sent', 'sms_server')).toEqual({
      state: 'sent',
      failure_type: 'sms_server',
    });
    expect(planSmsWriteFromState('sent')).toEqual({ state: 'sent', failure_type: null });
  });

  test('any other state writes nothing', () => {
    expect(planSmsWriteFromState('pending')).toBeNull();
    expect(planSmsWriteFromState('error', 'sms_server')).toBeNull();
  });
});

describe('getIgnoredNotificationStatuses (_update_sms_notifications, :80-88)', () => {
  test('each notification status has its ignore list', () => {
    expect(getIgnoredNotificationStatuses('canceled')).toEqual([
      'canceled',
      'process',
      'pending',
      'sent',
    ]);
    expect(getIgnoredNotificationStatuses('ready')).toEqual([
      'ready',
      'process',
      'pending',
      'sent',
    ]);
    expect(getIgnoredNotificationStatuses('process')).toEqual(['process', 'pending', 'sent']);
    expect(getIgnoredNotificationStatuses('pending')).toEqual(['pending', 'sent']);
    expect(getIgnoredNotificationStatuses('bounce')).toEqual(['bounce', 'sent']);
    expect(getIgnoredNotificationStatuses('sent')).toEqual(['sent']);
    expect(getIgnoredNotificationStatuses('exception')).toEqual(['exception']);
  });
});

describe('planNotificationUpdate (_update_sms_notifications, :77-99)', () => {
  test('keeps the notifications that are not already past the new status', () => {
    expect(planNotificationUpdate('sent', null, null, ['ready', 'pending', 'sent', null])).toEqual({
      indexesToUpdate: [0, 1, 3],
      writeValues: {
        notification_status: 'sent',
        failure_type: null,
        failure_reason: null,
      },
      notifyMessage: true,
    });
  });

  test('writes the failure type and reason', () => {
    expect(planNotificationUpdate('exception', 'sms_server', 'gateway down', ['ready'])).toEqual({
      indexesToUpdate: [0],
      writeValues: {
        notification_status: 'exception',
        failure_type: 'sms_server',
        failure_reason: 'gateway down',
      },
      notifyMessage: true,
    });
  });

  test('notifies the message unless the context skips it', () => {
    const skipped = planNotificationUpdate('pending', null, null, ['ready'], true);
    expect(skipped.notifyMessage).toBe(false);
    expect(skipped.indexesToUpdate).toEqual([0]);
  });

  test('does nothing when every notification is already past the status', () => {
    expect(planNotificationUpdate('sent', null, null, ['sent'])).toEqual({
      indexesToUpdate: [],
      writeValues: null,
      notifyMessage: false,
    });
  });
});

describe('planSmsTrackerStateUpdate (_action_update_from_sms_state, :58-61)', () => {
  test('plans the state mapping, the SMS write and the notification update', () => {
    expect(planSmsTrackerStateUpdate('sent', null, null, ['pending'])).toEqual({
      notificationStatus: 'sent',
      smsWrite: { state: 'sent', failure_type: null },
      notificationUpdate: {
        indexesToUpdate: [0],
        writeValues: {
          notification_status: 'sent',
          failure_type: null,
          failure_reason: null,
        },
        notifyMessage: true,
      },
    });
  });

  test('an error state maps to exception and writes no SMS', () => {
    const plan = planSmsTrackerStateUpdate('error', 'sms_server', 'gateway down', ['ready']);
    expect(plan.notificationStatus).toBe('exception');
    expect(plan.smsWrite).toBeNull();
    expect(plan.notificationUpdate.writeValues).toEqual({
      notification_status: 'exception',
      failure_type: 'sms_server',
      failure_reason: 'gateway down',
    });
  });
});
