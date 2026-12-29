import { describe, expect, test } from 'bun:test';

import {
  SOURCE_MAILING_FIELD,
  SOURCE_MAILING_GROUP_FILTER,
  SOURCE_MAILING_TARGET_MODEL,
  addSourceMailingToLogValidParameters,
  addSourceMailingToMessageCreateValidFieldNames,
  isSourceMailingField,
  propagateSourceMailingId,
} from '../index';

// Odoo 20 source: odoo-old/addons/mail_tracking_mass_mailing (pinned 67611077d3ee).
// The addon has no Odoo tests; cases derive from the source.

describe('source mailing field constants', () => {
  test('field name matches the Odoo field', () => {
    expect(SOURCE_MAILING_FIELD).toBe('source_mailing_id');
  });

  test('target model is mailing.mailing', () => {
    expect(SOURCE_MAILING_TARGET_MODEL).toBe('mailing.mailing');
  });

  test('group filter name', () => {
    expect(SOURCE_MAILING_GROUP_FILTER).toBe('group_by_source_mailing_id');
  });

  test('isSourceMailingField', () => {
    expect(isSourceMailingField('source_mailing_id')).toBe(true);
    expect(isSourceMailingField('source_view_id')).toBe(false);
  });
});

describe('addSourceMailingToMessageCreateValidFieldNames (mail_thread.py:5-8)', () => {
  test('adds source_mailing_id to the base set', () => {
    const base = new Set(['body', 'subject']);
    const result = addSourceMailingToMessageCreateValidFieldNames(base);
    expect(result.has('body')).toBe(true);
    expect(result.has('source_mailing_id')).toBe(true);
    expect(base.has('source_mailing_id')).toBe(false); // input not mutated
  });

  test('works with an array base', () => {
    const result = addSourceMailingToMessageCreateValidFieldNames(['body']);
    expect(Array.from(result).sort()).toEqual(['body', 'source_mailing_id']);
  });

  test('idempotent when already present', () => {
    const result = addSourceMailingToMessageCreateValidFieldNames(new Set(['source_mailing_id']));
    expect(result.size).toBe(1);
  });
});

describe('addSourceMailingToLogValidParameters (mail_thread.py:9-12)', () => {
  test('adds source_mailing_id to the base set', () => {
    const result = addSourceMailingToLogValidParameters(['foo']);
    expect(result.has('foo')).toBe(true);
    expect(result.has('source_mailing_id')).toBe(true);
  });
});

describe('propagateSourceMailingId (mail_compose_message.py:8-12)', () => {
  test('sets source_mailing_id from the mailing id', () => {
    expect(propagateSourceMailingId({ subject: 'hi' }, 42)).toEqual({
      subject: 'hi',
      source_mailing_id: 42,
    });
  });

  test('empty mailing becomes null', () => {
    expect(propagateSourceMailingId({ subject: 'hi' }, null)).toEqual({
      subject: 'hi',
      source_mailing_id: null,
    });
    expect(propagateSourceMailingId({ subject: 'hi' }, undefined)).toEqual({
      subject: 'hi',
      source_mailing_id: null,
    });
  });

  test('does not mutate input', () => {
    const input = { subject: 'hi' };
    propagateSourceMailingId(input, 7);
    expect(input).toEqual({ subject: 'hi' });
  });
});
