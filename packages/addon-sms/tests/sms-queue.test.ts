import { describe, expect, test } from 'bun:test';

import {
  getSendBatchSize,
  planResendFailed,
  planSmsQueueProgress,
  resolveSmsCompany,
  splitSmsBatch,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/sms_sms.py:129-154, :156-177 and
// odoo/tools/misc.py:630-643. Odoo test case:
// odoo-old/addons/test_mail_sms/tests/test_sms_sms.py test_sms_send_batch_size
// (:30-43): 10 SMS with a batch size of 3 are sent in 4 batches.

describe('getSendBatchSize (_get_send_batch_size, :169-170)', () => {
  test('a configured size is used', () => {
    expect(getSendBatchSize(3)).toBe(3);
  });

  test('an unset or zero config falls back to 500', () => {
    expect(getSendBatchSize(0)).toBe(500);
    expect(getSendBatchSize(null)).toBe(500);
    expect(getSendBatchSize(undefined)).toBe(500);
  });

  test('a negative value is kept: Odoo only falls back on falsy values', () => {
    expect(getSendBatchSize(-2)).toBe(-2);
  });
});

describe('splitSmsBatch (_split_batch, :175-177)', () => {
  test('10 ids with batch size 3 give 4 batches', () => {
    const ids = Array.from({ length: 10 }, (_, index) => index + 1);
    expect(splitSmsBatch(ids, 3)).toEqual([[1, 2, 3], [4, 5, 6], [7, 8, 9], [10]]);
  });

  test('a zero batch size yields no batch, like islice(iterator, 0)', () => {
    expect(splitSmsBatch([1, 2, 3], 0)).toEqual([]);
  });

  test('a negative batch size raises, like islice', () => {
    expect(() => splitSmsBatch([1, 2, 3], -1)).toThrow(RangeError);
  });
});

describe('planSmsQueueProgress (_process_queue, :156-167)', () => {
  test('no records: nothing is committed', () => {
    expect(planSmsQueueProgress(0, 3, 10)).toBeNull();
  });

  test('a full batch reports the remaining count', () => {
    expect(planSmsQueueProgress(3, 3, 10)).toEqual({ processed: 3, remaining: 10 });
  });

  test('a partial batch reports no remaining count', () => {
    expect(planSmsQueueProgress(2, 3, 10)).toEqual({ processed: 2, remaining: 0 });
  });
});

describe('resolveSmsCompany (_get_sms_company, :172-173)', () => {
  test('the mail message company wins', () => {
    expect(resolveSmsCompany(5n, 2n)).toBe(5n);
  });

  test('without one the current company is used', () => {
    expect(resolveSmsCompany(null, 2n)).toBe(2n);
  });
});

describe('planResendFailed (resend_failed, :129-154)', () => {
  const records = [
    { id: 1n, state: 'error' as const, toDelete: false },
    { id: 2n, state: 'sent' as const, toDelete: false },
    { id: 3n, state: 'error' as const, toDelete: true },
  ];

  test('only error records not marked for deletion are resent', () => {
    const plan = planResendFailed(records, 0);
    expect(plan.resendIds).toEqual([1n]);
  });

  test('a resend that removes some records reports success with the full total', () => {
    const plan = planResendFailed(records, 0);
    expect(plan.notification).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        title: 'Success',
        message: '1 out of the 3 selected SMS Text Messages have successfully been resent.',
        type: 'success',
      },
    });
  });

  test('records still existing after the send report a danger', () => {
    const plan = planResendFailed(records, 1);
    expect(plan.notification.params).toEqual({
      title: 'Warning',
      message: 'The SMS Text Messages could not be resent.',
      type: 'danger',
    });
  });

  test('nothing to resend keeps the warning', () => {
    const plan = planResendFailed([{ id: 2n, state: 'sent', toDelete: false }], 0);
    expect(plan.resendIds).toEqual([]);
    expect(plan.notification.params).toEqual({
      title: 'Warning',
      message: 'There are no SMS Text Messages to resend.',
      type: 'danger',
    });
  });
});
