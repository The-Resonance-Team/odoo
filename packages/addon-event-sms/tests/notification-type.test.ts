import { describe, expect, test } from 'bun:test';

import {
  computeEventSmsNotificationType,
  EVENT_TEMPLATE_MODELS,
  templateModelByNotificationType,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_sms/models/event_mail.py:10-13 and
// event_type_mail.py:10-13, over event/models/event_mail.py:105-108 and
// event_type_mail.py:31-34. Odoo case: event_sms/tests/test_sms_schedule.py:
// 43-56 creates schedulers whose template_ref is an sms.template with
// notification_type 'sms' (subscription and reminder).

describe('computeEventSmsNotificationType (event_mail.py:10-13, event_type_mail.py:10-13)', () => {
  test('an sms.template reference makes the scheduler SMS', () => {
    // :12-13 filtered on template_ref._name == 'sms.template'.
    expect(computeEventSmsNotificationType('sms.template')).toBe('sms');
  });

  test('a mail.template reference keeps the super mail type', () => {
    // event/models/event_mail.py:108 assigns mail before the SMS filter.
    expect(computeEventSmsNotificationType('mail.template')).toBe('mail');
  });

  test('no template keeps mail', () => {
    // :12 requires template_ref before reading its _name.
    expect(computeEventSmsNotificationType(null)).toBe('mail');
    expect(computeEventSmsNotificationType(undefined)).toBe('mail');
    expect(computeEventSmsNotificationType('')).toBe('mail');
  });
});

describe('templateModelByNotificationType (event_mail.py:27-30)', () => {
  test('mail keeps the event mapping and sms maps to sms.template', () => {
    // event/models/event_mail.py:383-386 returns mail.template; :29 adds sms.
    expect(templateModelByNotificationType('mail')).toBe('mail.template');
    expect(templateModelByNotificationType('sms')).toBe('sms.template');
    expect(EVENT_TEMPLATE_MODELS).toEqual({ mail: 'mail.template', sms: 'sms.template' });
  });
});
