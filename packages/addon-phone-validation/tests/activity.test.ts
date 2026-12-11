import { describe, expect, test } from 'bun:test';

import {
  type SchedulePhonePair,
  getPhoneNumberFromRecord,
  planActivitySchedulePhone,
} from '../index';

// Odoo 20 source: odoo-old/addons/phone_validation/models
//   mail_activity.py _get_phone_number_from_record :9-14
//   mail_activity_mixin.py _activity_schedule_postprocess :9-25
// Odoo test cases: addons/phone_validation/tests/test_mail_activity_schedule.py
//   test_call_activity_phone, test_call_activity_phone_falls_back_on_raw_phone,
//   test_call_activity_schedule_does_not_update_multiple_related_partners.

describe('getPhoneNumberFromRecord', () => {
  test('the formatted phone wins', () => {
    // test_call_activity_phone: activity.phone == partner.phone_formatted
    expect(
      getPhoneNumberFromRecord({
        phoneFormatted: '+32 498 70 70 70',
        numberFields: ['mobile', 'phone'],
        values: { phone: '0498707070' },
      }),
    ).toBe('+32 498 70 70 70');
  });

  test('the raw phone falls back when formatting failed', () => {
    // test_call_activity_phone_falls_back_on_raw_phone
    expect(
      getPhoneNumberFromRecord({
        phoneFormatted: null,
        numberFields: ['mobile', 'phone'],
        values: { phone: 'not a phone number' },
      }),
    ).toBe('not a phone number');
  });

  test('the first non-empty number field is used', () => {
    expect(
      getPhoneNumberFromRecord({
        phoneFormatted: null,
        numberFields: ['mobile', 'phone'],
        values: { mobile: null, phone: '+12025550182' },
      }),
    ).toBe('+12025550182');
  });

  test('no phone anywhere is null', () => {
    expect(
      getPhoneNumberFromRecord({
        phoneFormatted: null,
        numberFields: ['phone'],
        values: { phone: null },
      }),
    ).toBeNull();
  });
});

describe('planActivitySchedulePhone', () => {
  const base: SchedulePhonePair = {
    recordId: 1,
    activityCategory: 'phonecall',
    activityPhone: '+1 202-555-0182',
    partners: [{ id: 9, hasWriteAccess: true, phone: null }],
  };

  test('a call activity fills a single writable partner without phone', () => {
    // test_call_activity_phone: only Call activities copy the phone
    expect(planActivitySchedulePhone([base])).toEqual([
      { recordId: 1, partnerId: 9, phone: '+1 202-555-0182' },
    ]);
  });

  test('a non-call activity copies nothing', () => {
    expect(planActivitySchedulePhone([{ ...base, activityCategory: 'todo' }])).toEqual([]);
  });

  test('an activity without phone copies nothing', () => {
    expect(planActivitySchedulePhone([{ ...base, activityPhone: null }])).toEqual([]);
  });

  test('several related partners are not updated', () => {
    // test_call_activity_schedule_does_not_update_multiple_related_partners
    expect(
      planActivitySchedulePhone([
        {
          ...base,
          partners: [
            { id: 9, hasWriteAccess: true, phone: null },
            { id: 10, hasWriteAccess: true, phone: null },
          ],
        },
      ]),
    ).toEqual([]);
  });

  test('a partner without write access is not updated', () => {
    expect(
      planActivitySchedulePhone([
        { ...base, partners: [{ id: 9, hasWriteAccess: false, phone: null }] },
      ]),
    ).toEqual([]);
  });

  test('an existing partner phone is kept', () => {
    // test_call_activity_schedule_phone: keep existing partner
    expect(
      planActivitySchedulePhone([
        { ...base, partners: [{ id: 9, hasWriteAccess: true, phone: '+1 202 555 0100' }] },
      ]),
    ).toEqual([]);
  });
});
