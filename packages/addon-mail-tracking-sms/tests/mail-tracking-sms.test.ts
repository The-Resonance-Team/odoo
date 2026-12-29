import { describe, expect, test } from 'bun:test';

import {
  SOURCE_SMS_TEMPLATE_FIELD,
  getMessageCreateValidFieldNames,
  getLogValidParameters,
  prepareSmsCommentValues,
  prepareMassLogValues,
} from '../index';

describe('getMessageCreateValidFieldNames (mail_thread.py:7-10)', () => {
  test('adds source_sms_template_id to the base set', () => {
    const base = new Set(['id', 'body', 'source_template_id']);
    const result = getMessageCreateValidFieldNames(base);
    expect(result.has('source_sms_template_id')).toBe(true);
    expect(result.has('source_template_id')).toBe(true);
    expect(result.size).toBe(base.size + 1);
  });

  test('does not mutate the input set', () => {
    const base = new Set(['id']);
    getMessageCreateValidFieldNames(base);
    expect(base.has('source_sms_template_id')).toBe(false);
  });

  test('is idempotent when the field is already present', () => {
    const base = new Set(['source_sms_template_id']);
    const result = getMessageCreateValidFieldNames(base);
    expect(result.size).toBe(1);
  });
});

describe('getLogValidParameters (mail_thread.py:12-15)', () => {
  test('adds source_sms_template_id to the base set', () => {
    const base = new Set(['body']);
    const result = getLogValidParameters(base);
    expect(Array.from(result)).toContain('source_sms_template_id');
  });
});

describe('prepareSmsCommentValues (sms_composer.py:7-10)', () => {
  test('extends base values with the template id', () => {
    const base = { number_field: 'mobile', sms_type: 'marketing' };
    expect(prepareSmsCommentValues(base, 42n)).toEqual({
      number_field: 'mobile',
      sms_type: 'marketing',
      source_sms_template_id: 42n,
    });
  });

  test('does not mutate the base values', () => {
    const base = { number_field: 'mobile' };
    prepareSmsCommentValues(base, 7n);
    expect(base).toEqual({ number_field: 'mobile' });
  });

  test('a missing template becomes null', () => {
    expect(prepareSmsCommentValues({}, null)).toEqual({ source_sms_template_id: null });
  });
});

describe('prepareMassLogValues (sms_composer.py:12-15)', () => {
  test('extends base log values with the template id', () => {
    const base = { bodies: { 1: 'hi' }, message_type: 'sms' };
    expect(prepareMassLogValues(base, 99n)).toEqual({
      bodies: { 1: 'hi' },
      message_type: 'sms',
      source_sms_template_id: 99n,
    });
  });
});

describe('SOURCE_SMS_TEMPLATE_FIELD', () => {
  test('matches the Odoo field name', () => {
    expect(SOURCE_SMS_TEMPLATE_FIELD).toBe('source_sms_template_id');
  });
});
