import { describe, expect, test } from 'bun:test';

import {
  getSmsSendBatchSize,
  planSmsCallResultHook,
  planSmsSplitByApi,
  resolveRecordCompanyId,
  resolveSmsCompanyId,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/models/sms_sms.py:24-76.
// Odoo test cases: odoo-old/addons/sms_twilio/tests/test_sms_twilio.py
// test_send_with_multi_company (:87-213) for the per-company split and the
// record_company_id propagation.

describe('resolveRecordCompanyId (create, :24-28)', () => {
  test('an explicit company wins over the current one', () => {
    expect(resolveRecordCompanyId(5n, 1n)).toBe(5n);
  });

  test('a missing company takes the current one', () => {
    expect(resolveRecordCompanyId(null, 1n)).toBe(1n);
    expect(resolveRecordCompanyId(undefined, 1n)).toBe(1n);
  });
});

describe('planSmsSplitByApi (_split_by_api, :33-48)', () => {
  const companies = [
    { id: 1n, smsProvider: 'twilio' as const },
    { id: 2n, smsProvider: 'iap' as const },
    { id: 3n, smsProvider: 'iap' as const },
  ];

  test('groups Twilio SMS by company and collects the rest for super', () => {
    expect(
      planSmsSplitByApi(
        [
          { smsId: 10n, companyId: 1n },
          { smsId: 11n, companyId: 2n },
          { smsId: 12n, companyId: 1n },
          { smsId: 13n, companyId: 3n },
        ],
        companies,
      ),
    ).toEqual({
      twilioBatches: [{ companyId: 1n, smsIds: [10n, 12n] }],
      iapSmsIds: [11n, 13n],
    });
  });

  test('Twilio batches keep the first-seen company order', () => {
    const result = planSmsSplitByApi(
      [
        { smsId: 10n, companyId: 2n },
        { smsId: 11n, companyId: 1n },
      ],
      [
        { id: 1n, smsProvider: 'twilio' },
        { id: 2n, smsProvider: 'twilio' },
      ],
    );
    expect(result.twilioBatches.map((batch) => batch.companyId)).toEqual([2n, 1n]);
    expect(result.iapSmsIds).toEqual([]);
  });

  test('a company missing from the list goes through the base API', () => {
    expect(planSmsSplitByApi([{ smsId: 10n, companyId: 9n }], companies).iapSmsIds).toEqual([10n]);
  });
});

describe('resolveSmsCompanyId (_get_sms_company, :50-51)', () => {
  test('message company, then record company, then current', () => {
    expect(
      resolveSmsCompanyId({
        messageRecordCompanyId: 3n,
        recordCompanyId: 2n,
        currentCompanyId: 1n,
      }),
    ).toBe(3n);
    expect(resolveSmsCompanyId({ recordCompanyId: 2n, currentCompanyId: 1n })).toBe(2n);
    expect(resolveSmsCompanyId({ currentCompanyId: 1n })).toBe(1n);
  });
});

describe('getSmsSendBatchSize (_get_send_batch_size, :53-57)', () => {
  test('a Twilio company uses the Twilio config or 10', () => {
    expect(getSmsSendBatchSize(['twilio', 'iap'], 25, 500)).toBe(25);
    expect(getSmsSendBatchSize(['iap', 'twilio'], null, 500)).toBe(10);
    expect(getSmsSendBatchSize(['twilio'], 0, 500)).toBe(10);
  });

  test('otherwise the base batch size applies', () => {
    expect(getSmsSendBatchSize(['iap'], 25, 500)).toBe(500);
    expect(getSmsSendBatchSize(['iap'], 25, 250)).toBe(250);
    expect(getSmsSendBatchSize([], 25, null)).toBe(500);
  });
});

describe('planSmsCallResultHook (_handle_call_result_hook, :59-76)', () => {
  const companies = [
    { id: 1n, smsProvider: 'twilio' as const },
    { id: 2n, smsProvider: 'iap' as const },
  ];

  test('stores the Twilio sid on the trackers of the matching uuid', () => {
    expect(
      planSmsCallResultHook(
        [
          { id: 10n, uuid: 'u1', companyId: 1n, trackerId: 100n },
          { id: 11n, uuid: 'u1', companyId: 1n, trackerId: 101n },
          { id: 12n, uuid: 'u2', companyId: 2n, trackerId: 102n },
        ],
        companies,
        [
          { uuid: 'u1', smsTwilioSid: 'SM1' },
          { uuid: 'u2', smsTwilioSid: 'SM2' },
        ],
      ),
    ).toEqual({
      trackerUpdates: [
        { trackerId: 100n, smsTwilioSid: 'SM1' },
        { trackerId: 101n, smsTwilioSid: 'SM1' },
      ],
      iapSmsIds: [12n],
    });
  });

  test('a result without sid or a missing tracker updates nothing', () => {
    expect(
      planSmsCallResultHook(
        [
          { id: 10n, uuid: 'u1', companyId: 1n, trackerId: 100n },
          { id: 11n, uuid: 'u2', companyId: 1n, trackerId: null },
        ],
        companies,
        [
          { uuid: 'u1', smsTwilioSid: null },
          { uuid: 'u2', smsTwilioSid: 'SM2' },
        ],
      ).trackerUpdates,
    ).toEqual([]);
  });

  test('the same tracker reached twice keeps one entry with the last sid', () => {
    expect(
      planSmsCallResultHook(
        [
          { id: 10n, uuid: 'u1', companyId: 1n, trackerId: 100n },
          { id: 11n, uuid: 'u1', companyId: 1n, trackerId: 100n },
        ],
        companies,
        [
          { uuid: 'u1', smsTwilioSid: 'SM1' },
          { uuid: 'u1', smsTwilioSid: 'SM2' },
        ],
      ).trackerUpdates,
    ).toEqual([{ trackerId: 100n, smsTwilioSid: 'SM2' }]);
  });
});
