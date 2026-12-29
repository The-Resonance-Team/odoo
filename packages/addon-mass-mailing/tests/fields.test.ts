import { describe, expect, test } from 'bun:test';

import {
  AB_TESTING_WINNER_SELECTION,
  FAILURE_TYPE_SELECTION,
  MAILING_STATE_ORDER,
  MAILING_STATE_SELECTION,
  MAILING_TYPE_SELECTION,
  REPLY_TO_MODE_SELECTION,
  selectionLabel,
  TRACE_STATUS_SELECTION,
} from '../index';

describe('selection maps (fields.ts)', () => {
  test('mailing type has the single Email entry (mailing.py:136)', () => {
    expect(MAILING_TYPE_SELECTION).toEqual([['mail', 'Email']]);
    expect(selectionLabel(MAILING_TYPE_SELECTION, 'mail')).toBe('Email');
    expect(selectionLabel(MAILING_TYPE_SELECTION, 'sms')).toBe(false);
  });

  test('state selection and order rank agree (mailing.py:123-129, 250-267)', () => {
    expect(MAILING_STATE_SELECTION.map(([value]) => value)).toEqual([
      'draft',
      'in_queue',
      'sending',
      'done',
    ]);
    expect(MAILING_STATE_SELECTION.map(([value]) => MAILING_STATE_ORDER[value])).toEqual([
      1, 2, 3, 4,
    ]);
  });

  test('reply-to mode order (mailing.py:138-142)', () => {
    expect(REPLY_TO_MODE_SELECTION.map(([value]) => value)).toEqual(['update', 'new']);
  });

  test('trace statuses and failure types (mailing_trace.py:93-118)', () => {
    expect(TRACE_STATUS_SELECTION.map(([value]) => value)).toEqual([
      'outgoing',
      'process',
      'pending',
      'sent',
      'open',
      'reply',
      'bounce',
      'error',
      'cancel',
    ]);
    expect(FAILURE_TYPE_SELECTION).toHaveLength(11);
    expect(selectionLabel(FAILURE_TYPE_SELECTION, 'mail_bl')).toBe('Blacklisted Address');
  });

  test('A/B winner selections (utm_campaign.py:33-37)', () => {
    expect(AB_TESTING_WINNER_SELECTION.map(([value]) => value)).toEqual([
      'manual',
      'opened_ratio',
      'clicks_ratio',
      'replied_ratio',
    ]);
  });
});
