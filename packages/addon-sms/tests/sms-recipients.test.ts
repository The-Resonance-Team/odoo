import { describe, expect, test } from 'bun:test';

import { resolveSmsRecipients } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_thread.py _message_sms
// :113-126, on top of phone_validation _phone_get_recipients_info
// (models/models.py:147-251), ported in @odoo/addon-phone-validation.
// Odoo test case: odoo-old/addons/test_mail_sms/tests/test_sms_performance.py
// test_message_sms_record_1_partner (:36-49) exercises the partner path.

const info = (values: Partial<Parameters<typeof resolveSmsRecipients>[0]['info']>) => ({
  partnerIndex: null,
  sanitized: null,
  number: null,
  partnerStore: false,
  fieldStore: null,
  ...values,
});

describe('resolveSmsRecipients (_message_sms, mail_thread.py:113-126)', () => {
  test('a sanitized number is forced for the partner and the partner is prepended', () => {
    const result = resolveSmsRecipients({
      info: info({ partnerIndex: 0, sanitized: '+32123', number: '0123' }),
      partners: [{ id: 7n }],
      partnerIds: [9n],
    });
    expect(result.partnerIds).toEqual([7n, 9n]);
    expect(result.smsNumbers).toEqual([]);
    expect(result.smsPidToNumber).toEqual(new Map([[7n, '+32123']]));
  });

  test('the sanitized number wins over the raw one', () => {
    const result = resolveSmsRecipients({
      info: info({ partnerIndex: 0, sanitized: '+32123', number: '0123' }),
      partners: [{ id: 7n }],
    });
    expect(result.smsPidToNumber.get(7n)).toBe('+32123');
  });

  test('without a partner the number is prepended to sms_numbers', () => {
    const result = resolveSmsRecipients({
      info: info({ number: '0123' }),
      partners: [],
      smsNumbers: ['other'],
    });
    expect(result.partnerIds).toEqual([]);
    expect(result.smsNumbers).toEqual(['0123', 'other']);
  });

  test('without a partner or number a void number is queued', () => {
    const result = resolveSmsRecipients({
      info: info({}),
      partners: [],
      smsNumbers: [],
    });
    expect(result.smsNumbers).toEqual([null]);
  });

  test('existing sms numbers are kept when there is no number to queue', () => {
    const result = resolveSmsRecipients({
      info: info({}),
      partners: [],
      smsNumbers: ['other'],
    });
    expect(result.smsNumbers).toEqual(['other']);
  });

  test('a partner index without a partner falls back to the number branch', () => {
    const result = resolveSmsRecipients({
      info: info({ partnerIndex: 0, number: '0123' }),
      partners: [],
    });
    expect(result.partnerIds).toEqual([]);
    expect(result.smsNumbers).toEqual(['0123']);
  });

  test('an existing pid to number map is copied and updated', () => {
    const given = new Map([[1n, 'one']]);
    const result = resolveSmsRecipients({
      info: info({ partnerIndex: 0, sanitized: '+32123' }),
      partners: [{ id: 7n }],
      smsPidToNumber: given,
    });
    expect(result.smsPidToNumber).toEqual(
      new Map([
        [1n, 'one'],
        [7n, '+32123'],
      ]),
    );
    expect(given).toEqual(new Map([[1n, 'one']]));
  });
});
