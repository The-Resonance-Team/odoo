import { describe, expect, test } from 'bun:test';

import {
  formatSmsNumber,
  getNotifyValidParameters,
  planMessageSmsRecipients,
  planSmsScheduleMass,
  shouldCancelSmsNotifications,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_thread.py. Cases marked with
// an Odoo test cite odoo-old/addons/test_mail_sms/tests/test_sms_post.py or
// odoo-old/addons/test_mail_sms/tests/test_sms_management.py.

describe('planMessageSmsRecipients (mail_thread.py:96-136)', () => {
  const emptyInfo = { partnerIds: [] as bigint[], number: null, sanitized: null };

  test('a forced number field sets the first partner number (test_message_sms_on_field_w_partner)', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: null,
      smsNumbers: null,
      info: { partnerIds: [1n], number: '0456', sanitized: '+32456' },
    });
    expect(plan.partnerIds).toEqual([1n]);
    expect(plan.smsNumbers).toEqual([]);
    expect(plan.smsPidToNumber.get(1n)).toBe('+32456');
  });

  test('the sanitized number wins, the raw number is the fallback', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: null,
      smsNumbers: null,
      info: { partnerIds: [1n], number: '0456', sanitized: null },
    });
    expect(plan.smsPidToNumber.get(1n)).toBe('0456');
  });

  test('without a partner the number becomes an additional number (test_message_sms_on_field_wo_partner)', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: null,
      smsNumbers: null,
      info: { partnerIds: [], number: '0456', sanitized: null },
    });
    expect(plan.partnerIds).toEqual([]);
    expect(plan.smsNumbers).toEqual(['0456']);
  });

  test('an existing additional number list is prepended to', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: null,
      smsNumbers: ['111'],
      info: { partnerIds: [], number: '0456', sanitized: null },
    });
    expect(plan.smsNumbers).toEqual(['0456', '111']);
  });

  test('without partner or number the falsy entry produces a fixable notification (test_message_sms_on_field_wo_partner_wo_value)', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: null,
      smsNumbers: null,
      info: emptyInfo,
    });
    expect(plan.smsNumbers).toEqual([null]);
  });

  test('without partner or number an existing list is kept', () => {
    const plan = planMessageSmsRecipients({
      partnerIds: null,
      smsNumbers: ['111'],
      info: emptyInfo,
    });
    expect(plan.smsNumbers).toEqual(['111']);
  });

  test('a partner without a number is added but no number is invented', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'phone',
      partnerIds: null,
      smsNumbers: null,
      info: { partnerIds: [1n], number: null, sanitized: null },
    });
    expect(plan.partnerIds).toEqual([1n]);
    expect(plan.smsNumbers).toEqual([]);
    expect(plan.smsPidToNumber.size).toBe(0);
  });

  test('info partners are prepended to the given partners', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: [2n],
      smsNumbers: null,
      info: { partnerIds: [1n], number: '0456', sanitized: null },
    });
    expect(plan.partnerIds).toEqual([1n, 2n]);
  });

  test('an empty partner list is not Odoo False, so the info is not read', () => {
    const plan = planMessageSmsRecipients({
      partnerIds: [],
      smsNumbers: null,
      info: { partnerIds: [1n], number: '0456', sanitized: null },
    });
    expect(plan.partnerIds).toEqual([]);
    expect(plan.smsNumbers).toEqual([]);
    expect(plan.smsPidToNumber.size).toBe(0);
  });

  test('given sms numbers skip the default info lookup', () => {
    const plan = planMessageSmsRecipients({
      partnerIds: null,
      smsNumbers: ['111'],
      info: { partnerIds: [1n], number: '0456', sanitized: null },
    });
    expect(plan.partnerIds).toEqual([]);
    expect(plan.smsNumbers).toEqual(['111']);
  });

  test('an existing pid to number map is kept and overridden for the first info partner', () => {
    const plan = planMessageSmsRecipients({
      numberField: 'mobile',
      partnerIds: null,
      smsNumbers: null,
      smsPidToNumber: new Map([[2n, '222']]),
      info: { partnerIds: [1n], number: '0456', sanitized: null },
    });
    expect([...plan.smsPidToNumber]).toEqual([
      [2n, '222'],
      [1n, '0456'],
    ]);
  });
});

describe('planSmsScheduleMass (mail_thread.py:55-77)', () => {
  test('the mass composer context and create values (test_message_schedule_sms)', () => {
    expect(
      planSmsScheduleMass({ resModel: 'res.partner', resIds: [1n, 2n], body: 'Hello' }),
    ).toEqual({
      context: {
        default_res_model: 'res.partner',
        default_composition_mode: 'mass',
        default_template_id: false,
        default_res_ids: [1n, 2n],
        default_body: 'Hello',
      },
      createValues: { mass_force_send: false, mass_keep_log: true },
    });
  });

  test('with a template the body is not put in the context (test_message_schedule_sms_w_template)', () => {
    const plan = planSmsScheduleMass({
      resModel: 'res.partner',
      resIds: [1n],
      body: 'Hello',
      templateId: 7n,
    });
    expect(plan.context.default_template_id).toBe(7n);
    expect('default_body' in plan.context).toBe(false);
  });

  test('composer values override the fixed create values', () => {
    const plan = planSmsScheduleMass({
      resModel: 'res.partner',
      resIds: [1n],
      composerValues: { mass_keep_log: false, custom: 1 },
    });
    expect(plan.createValues).toEqual({
      mass_force_send: false,
      mass_keep_log: false,
      custom: 1,
    });
  });
});

describe('formatSmsNumber (phone_validation _phone_format)', () => {
  const provider = {
    parse: (number: string) => {
      if (number === 'bad') {
        throw new Error('cannot parse');
      }
      return number;
    },
    // Idempotent: parsePhone formats INTERNATIONAL and re-parses first.
    format: (number: string) => (number.startsWith('formatted(') ? number : `formatted(${number})`),
    possibleReason: () => 'possible' as const,
    isValid: () => true,
    countryCode: () => 32,
    regionCode: () => 'BE',
    nationalNumber: () => '456',
  };

  test('a formattable number is formatted', () => {
    expect(formatSmsNumber('0456', { code: 'BE', phoneCode: 32 }, provider)).toBe(
      'formatted(0456)',
    );
  });

  test('a number that cannot be formatted is kept', () => {
    expect(formatSmsNumber('bad', { code: 'BE', phoneCode: 32 }, provider)).toBe('bad');
  });

  test('an unset number stays Odoo False, an empty string stays empty', () => {
    // `_phone_format(...) or number`: False stays False, '' stays ''.
    expect(formatSmsNumber(null, { code: 'BE', phoneCode: 32 }, provider)).toBeNull();
    expect(formatSmsNumber('', { code: 'BE', phoneCode: 32 }, provider)).toBe('');
  });
});

describe('getNotifyValidParameters (mail_thread.py:232-236)', () => {
  test('the SMS parameters are added to the base ones', () => {
    expect([...getNotifyValidParameters(new Set(['message', 'partner_ids']))].sort()).toEqual(
      [
        'message',
        'partner_ids',
        'put_in_queue',
        'sms_content',
        'sms_numbers',
        'sms_pid_to_number',
        'sms_type',
      ].sort(),
    );
  });
});

describe('shouldCancelSmsNotifications (mail_thread.py:238-243)', () => {
  test('the sms type cancels its notifications (test_sms_notify_cancel)', () => {
    expect(shouldCancelSmsNotifications('sms')).toBe(true);
  });

  test('another notification type is left to the base method', () => {
    expect(shouldCancelSmsNotifications('email')).toBe(false);
  });
});
