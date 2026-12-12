import { describe, expect, test } from 'bun:test';

import { planSmsNotifications } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_thread.py
// _notify_thread_by_sms:146-230. Cases marked with an Odoo test cite
// odoo-old/addons/test_mail_sms/tests/test_sms_post.py.

describe('planSmsNotifications (mail_thread.py:146-230)', () => {
  const message = { id: 100n, authorId: 5n };
  const formatPhone = (number: string | null) => (number ? `+32:${number}` : null);

  test('an sms recipient becomes an outgoing SMS and a ready notification', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'Hello',
      formatPhone,
    });
    expect(plan.sms).toEqual([
      {
        body: 'Hello',
        mailMessageId: 100n,
        state: 'outgoing',
        smsType: null,
        partnerId: 1n,
        number: '+32:0456',
        failureType: null,
      },
    ]);
    expect(plan.notifications).toEqual([
      {
        authorId: 5n,
        mailMessageId: 100n,
        partnerId: 1n,
        smsNumber: '+32:0456',
        notificationType: 'sms',
        isRead: true,
        notificationStatus: 'ready',
        failureType: null,
        trackSms: true,
      },
    ]);
    expect(plan.queue).toBe(true);
  });

  test('a forced pid number overrides the partner phone (test_message_sms_internals_pid_to_number)', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'Hello',
      smsPidToNumber: new Map([[1n, '0999']]),
      formatPhone,
    });
    expect(plan.sms[0]?.number).toBe('+32:0999');
  });

  test('an unformattable number is kept as given (test_message_sms_w_numbers_invalid)', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: 'youpla' }],
      bodyPlain: 'Hello',
      formatPhone: () => null,
    });
    expect(plan.sms[0]?.number).toBe('youpla');
  });

  test('an additional number equal to a partner number is not sent twice (test_message_sms_internals_sms_numbers_duplicate)', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'Hello',
      smsNumbers: ['0456', '0789'],
      formatPhone,
    });
    expect(plan.sms.map((sms) => sms.number)).toEqual(['+32:0456', '+32:0789']);
    expect(plan.sms[1]?.partnerId).toBeNull();
  });

  test('a falsy additional number becomes an error notification (test_message_sms_model_w_partner_only_void)', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [],
      partners: [],
      bodyPlain: 'Hello',
      smsNumbers: [null],
      formatPhone,
    });
    expect(plan.sms).toEqual([
      {
        body: 'Hello',
        mailMessageId: 100n,
        state: 'error',
        smsType: null,
        partnerId: null,
        number: null,
        failureType: 'sms_number_missing',
      },
    ]);
    expect(plan.notifications[0]?.notificationStatus).toBe('exception');
    expect(plan.notifications[0]?.failureType).toBe('sms_number_missing');
    expect(plan.notifications[0]?.trackSms).toBe(false);
  });

  test('non-sms recipients are ignored', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'email' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'Hello',
      formatPhone,
    });
    expect(plan.sms).toEqual([]);
    expect(plan.notifications).toEqual([]);
    expect(plan.queue).toBe(false);
  });

  test('sms_content wins over the plaintext body, an empty one falls back', () => {
    const values = {
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'plain',
      formatPhone,
    };
    expect(planSmsNotifications({ ...values, smsContent: 'SMS body' }).sms[0]?.body).toBe(
      'SMS body',
    );
    expect(planSmsNotifications({ ...values, smsContent: '' }).sms[0]?.body).toBe('plain');
  });

  test('put_in_queue suppresses sending', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'Hello',
      putInQueue: true,
      formatPhone,
    });
    expect(plan.queue).toBe(false);
    expect(plan.sms).toHaveLength(1);
  });

  test('sms_type is carried to every SMS', () => {
    const plan = planSmsNotifications({
      message,
      recipientsData: [{ id: 1n, notif: 'sms' }],
      partners: [{ id: 1n, phone: '0456' }],
      bodyPlain: 'Hello',
      smsType: 'sms',
      formatPhone,
    });
    expect(plan.sms[0]?.smsType).toBe('sms');
  });
});
