import { describe, expect, test } from 'bun:test';

import { computeSmsIdAssignment } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/mail_notification.py
// _compute_sms_id:35-45. The addon ships no test for it; cases are derived from
// the source.

describe('computeSmsIdAssignment (mail_notification.py:35-45)', () => {
  const smsRecords = [{ id: 7n, toDelete: false }, { id: 8n, toDelete: true }, { id: 9n }];

  test('an SMS notification resolves an existing non-deleted sms id', () => {
    expect(computeSmsIdAssignment([{ notificationType: 'sms', smsIdInt: 7n }], smsRecords)).toEqual(
      [7n],
    );
  });

  test('a deleted sms is not resolved', () => {
    expect(computeSmsIdAssignment([{ notificationType: 'sms', smsIdInt: 8n }], smsRecords)).toEqual(
      [null],
    );
  });

  test('the to_delete filter only excludes True, so NULL still resolves', () => {
    expect(computeSmsIdAssignment([{ notificationType: 'sms', smsIdInt: 9n }], smsRecords)).toEqual(
      [9n],
    );
  });

  test('a missing sms record is not resolved', () => {
    expect(
      computeSmsIdAssignment([{ notificationType: 'sms', smsIdInt: 42n }], smsRecords),
    ).toEqual([null]);
  });

  test('a non-SMS notification stays empty even with an existing id', () => {
    expect(
      computeSmsIdAssignment([{ notificationType: 'email', smsIdInt: 7n }], smsRecords),
    ).toEqual([null]);
  });

  test('an SMS notification without sms_id_int stays empty', () => {
    expect(
      computeSmsIdAssignment([{ notificationType: 'sms', smsIdInt: null }], smsRecords),
    ).toEqual([null]);
  });

  test('one value per notification, in the given order', () => {
    expect(
      computeSmsIdAssignment(
        [
          { notificationType: 'sms', smsIdInt: 9n },
          { notificationType: 'email', smsIdInt: 7n },
          { notificationType: 'sms', smsIdInt: 7n },
          { notificationType: 'sms', smsIdInt: 7n },
        ],
        smsRecords,
      ),
    ).toEqual([9n, null, 7n, 7n]);
  });

  test('no notifications gives no values', () => {
    expect(computeSmsIdAssignment([], smsRecords)).toEqual([]);
  });
});
