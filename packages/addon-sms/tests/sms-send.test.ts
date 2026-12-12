import { describe, expect, test } from 'bun:test';

import {
  buildSmsMessages,
  collectNoCreditNotifications,
  planSmsSendFailure,
  planSmsSendResults,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/sms_sms.py:195-199, :202-210,
// :212-230 and :238-246; sms_api.py:37-41, :56-65 for the failure map.
// Odoo test cases: odoo-old/addons/test_mail_sms/tests/test_sms_sms.py
// test_sms_send_delete_none (:94-106), test_sms_send_raise (:108-112),
// test_sms_send_raise_catch (:114-117), test_sms_send_to_process (:119-122),
// test_sms_send_to_unknown_error (:124-127) and test_sms_send_delete_all
// (:51-76).

describe('buildSmsMessages (_send_with_api, :195-199)', () => {
  test('groups by body and keeps the first-seen order', () => {
    const messages = buildSmsMessages([
      { id: 1n, body: 'A', number: 'n1', uuid: 'u1', smsType: 'alert' },
      { id: 2n, body: 'B', number: 'n2', uuid: 'u2', smsType: 'alert' },
      { id: 3n, body: 'A', number: 'n3', uuid: 'u3', smsType: 'marketing' },
    ]);
    expect(messages).toEqual([
      {
        content: 'A',
        numbers: [
          { number: 'n1', uuid: 'u1' },
          { number: 'n3', uuid: 'u3' },
        ],
        smsType: 'marketing',
      },
      { content: 'B', numbers: [{ number: 'n2', uuid: 'u2' }], smsType: 'alert' },
    ]);
  });

  test('an empty body groups under null, and a group without marketing is alert', () => {
    expect(buildSmsMessages([{ id: 1n, body: null, number: null, uuid: 'u1' }])).toEqual([
      { content: null, numbers: [{ number: null, uuid: 'u1' }], smsType: 'alert' },
    ]);
  });
});

describe('planSmsSendFailure (_send_with_api error branch, :202-210)', () => {
  const records = [
    { id: 1n, uuid: 'a' },
    { id: 2n, uuid: 'b' },
  ];

  test('raise_exception re-raises instead of building results', () => {
    expect(planSmsSendFailure(records, true)).toEqual({ raise: true });
  });

  test('otherwise every record gets a server_error result', () => {
    expect(planSmsSendFailure(records, false)).toEqual({
      raise: false,
      results: [
        { uuid: 'a', state: 'server_error' },
        { uuid: 'b', state: 'server_error' },
      ],
    });
  });
});

describe('planSmsSendResults (_send_with_api, :212-230)', () => {
  const records = [
    { id: 1n, uuid: 'a' },
    { id: 2n, uuid: 'b' },
    { id: 3n, uuid: 'c' },
  ];
  const providerToFailureType = {
    wrong_number_format: 'sms_number_format',
    server_error: 'sms_server',
    insufficient_credit: 'sms_credit',
  };

  test('a success maps through IAP_TO_SMS_STATE_SUCCESS', () => {
    const updates = planSmsSendResults(records, [{ uuid: 'a', state: 'success' }]);
    expect(updates).toEqual([
      {
        smsId: 1n,
        state: 'pending',
        failureType: null,
        toDelete: true,
        tracker: {
          kind: 'sms-state',
          smsState: 'pending',
          failureType: null,
          failureReason: null,
        },
      },
    ]);
  });

  test('processing and delivered map to process and sent', () => {
    const updates = planSmsSendResults(records, [
      { uuid: 'a', state: 'processing' },
      { uuid: 'b', state: 'delivered' },
    ]);
    expect(updates.map((update) => update.state)).toEqual(['process', 'sent']);
  });

  test('a known provider failure updates the tracker from the error state', () => {
    const updates = planSmsSendResults(
      records,
      [{ uuid: 'b', state: 'wrong_number_format', failureReason: 'bad' }],
      { providerToFailureType },
    );
    expect(updates).toEqual([
      {
        smsId: 2n,
        state: 'error',
        failureType: 'sms_number_format',
        toDelete: true,
        tracker: {
          kind: 'sms-state',
          smsState: 'error',
          failureType: 'sms_number_format',
          failureReason: 'bad',
        },
      },
    ]);
  });

  test('an unknown provider state becomes unknown and updates from the provider error', () => {
    const updates = planSmsSendResults(records, [{ uuid: 'c', state: 'something_new' }], {
      providerToFailureType,
    });
    expect(updates).toEqual([
      {
        smsId: 3n,
        state: 'error',
        failureType: 'unknown',
        toDelete: true,
        tracker: { kind: 'provider-error', providerError: 'something_new', failureReason: null },
      },
    ]);
  });

  test('unlink_sent false keeps the records', () => {
    const updates = planSmsSendResults(records, [{ uuid: 'a', state: 'success' }], {
      unlinkSent: false,
    });
    expect(updates[0].toDelete).toBe(false);
  });

  test('results are grouped by state and failure reason', () => {
    const updates = planSmsSendResults(
      records,
      [
        { uuid: 'a', state: 'server_error', failureReason: 'boom' },
        { uuid: 'b', state: 'server_error', failureReason: 'other' },
      ],
      { providerToFailureType },
    );
    expect(updates.map((update) => update.tracker)).toEqual([
      { kind: 'sms-state', smsState: 'error', failureType: 'sms_server', failureReason: 'boom' },
      { kind: 'sms-state', smsState: 'error', failureType: 'sms_server', failureReason: 'other' },
    ]);
  });

  test('a result for an unknown uuid is ignored', () => {
    expect(planSmsSendResults(records, [{ uuid: 'zzz', state: 'success' }])).toEqual([]);
  });

  test('a uuid repeated in two groups yields two updates in group order', () => {
    const updates = planSmsSendResults(records, [
      { uuid: 'a', state: 'success' },
      { uuid: 'a', state: 'server_error' },
    ]);
    expect(updates.map((update) => [update.smsId, update.state])).toEqual([
      [1n, 'pending'],
      [1n, 'error'],
    ]);
  });
});

describe('collectNoCreditNotifications (_handle_call_result_hook, :238-246)', () => {
  test('one no-credit notification per insufficient_credit result', () => {
    const notifications = collectNoCreditNotifications(
      [
        { uuid: 'a', state: 'success' },
        { uuid: 'b', state: 'insufficient_credit' },
        { uuid: 'c', state: 'insufficient_credit' },
      ],
      'https://iap.example/buy',
    );
    expect(notifications).toEqual([
      {
        title: 'Not enough credits to send SMS',
        type: 'no_credit',
        get_credits_url: 'https://iap.example/buy',
      },
      {
        title: 'Not enough credits to send SMS',
        type: 'no_credit',
        get_credits_url: 'https://iap.example/buy',
      },
    ]);
  });

  test('no notification when no result lacks credit', () => {
    expect(collectNoCreditNotifications([{ uuid: 'a', state: 'success' }], 'url')).toEqual([]);
  });
});
