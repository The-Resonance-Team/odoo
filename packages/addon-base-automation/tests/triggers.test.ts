import { describe, expect, test } from 'bun:test';

import {
  CREATE_TRIGGERS,
  CREATE_WRITE_SET,
  MAIL_TRIGGERS,
  TIME_TRIGGERS,
  WRITE_TRIGGERS,
  getActionsSearchDomain,
  hooksForTrigger,
  isCreateTrigger,
  isMailTrigger,
  isTimeTrigger,
  isWriteTrigger,
  mailTriggerForMessage,
  shouldSkipMessageAutomation,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_automation/models/base_automation.py.

describe('trigger tables (base_automation.py:81-112)', () => {
  test('create, write, mail and time trigger lists are transcribed exactly', () => {
    expect(CREATE_TRIGGERS).toEqual([
      'on_create',
      'on_create_or_write',
      'on_priority_set',
      'on_stage_set',
      'on_state_set',
      'on_tag_set',
      'on_user_set',
    ]);
    expect(WRITE_TRIGGERS).toEqual([
      'on_write',
      'on_archive',
      'on_unarchive',
      'on_create_or_write',
      'on_priority_set',
      'on_stage_set',
      'on_state_set',
      'on_tag_set',
      'on_user_set',
    ]);
    expect(MAIL_TRIGGERS).toEqual(['on_message_received', 'on_message_sent']);
    expect(TIME_TRIGGERS).toEqual(['on_time', 'on_time_created', 'on_time_updated']);
  });

  test('CREATE_WRITE_SET is the union of the create and write tables', () => {
    expect(CREATE_WRITE_SET.has('on_create_or_write')).toBe(true);
    expect(CREATE_WRITE_SET.has('on_create')).toBe(true);
    expect(CREATE_WRITE_SET.has('on_unlink')).toBe(false);
    expect(CREATE_WRITE_SET.has('on_time')).toBe(false);
  });

  test('the membership predicates follow the tables', () => {
    expect(isCreateTrigger('on_stage_set')).toBe(true);
    expect(isCreateTrigger('on_write')).toBe(false);
    expect(isWriteTrigger('on_archive')).toBe(true);
    expect(isWriteTrigger('on_create')).toBe(false);
    expect(isMailTrigger('on_message_sent')).toBe(true);
    expect(isMailTrigger('on_time')).toBe(false);
    expect(isTimeTrigger('on_time_updated')).toBe(true);
    expect(isTimeTrigger('on_write')).toBe(false);
  });
});

describe('hooksForTrigger (_register_hook :1038-1055)', () => {
  test('create triggers patch create, write triggers patch write and compute', () => {
    expect(hooksForTrigger('on_create', false)).toEqual(['create']);
    expect(hooksForTrigger('on_write', false)).toEqual(['write', 'compute-field-value']);
    expect(hooksForTrigger('on_create_or_write', false)).toEqual([
      'create',
      'write',
      'compute-field-value',
    ]);
    expect(hooksForTrigger('on_priority_set', false)).toEqual([
      'create',
      'write',
      'compute-field-value',
    ]);
  });

  test('unlink and onchange have their own hooks, time and webhook none', () => {
    expect(hooksForTrigger('on_unlink', false)).toEqual(['unlink']);
    expect(hooksForTrigger('on_change', false)).toEqual(['onchange']);
    expect(hooksForTrigger('on_time', false)).toEqual([]);
    expect(hooksForTrigger('on_webhook', false)).toEqual([]);
  });

  test('mail triggers patch message_post only on mail threads', () => {
    expect(hooksForTrigger('on_message_received', true)).toEqual(['message-post']);
    expect(hooksForTrigger('on_message_received', false)).toEqual([]);
    // a non-mail trigger never adds the message hook
    expect(hooksForTrigger('on_create', true)).toEqual(['create']);
  });
});

describe('getActionsSearchDomain (_get_actions :673-683)', () => {
  test('filters on model name and trigger set', () => {
    expect(getActionsSearchDomain('res.partner', ['on_create', 'on_write'])).toEqual([
      ['model_name', '=', 'res.partner'],
      ['trigger', 'in', ['on_create', 'on_write']],
    ]);
  });
});

describe('mail message decisions (make_message_post :990-1014)', () => {
  test('no author or a shared author is an incoming message', () => {
    expect(mailTriggerForMessage({ hasAuthor: false, authorIsShared: false })).toBe(
      'on_message_received',
    );
    expect(mailTriggerForMessage({ hasAuthor: true, authorIsShared: true })).toBe(
      'on_message_received',
    );
    expect(mailTriggerForMessage({ hasAuthor: true, authorIsShared: false })).toBe(
      'on_message_sent',
    );
  });

  test('messages emitted during automations, internal ones and notifications are skipped', () => {
    const base = {
      actionDone: false,
      isInternal: false,
      subtypeInternal: false,
      messageType: 'comment',
    };
    expect(shouldSkipMessageAutomation(base)).toBe(false);
    expect(shouldSkipMessageAutomation({ ...base, actionDone: true })).toBe(true);
    expect(shouldSkipMessageAutomation({ ...base, isInternal: true })).toBe(true);
    expect(shouldSkipMessageAutomation({ ...base, subtypeInternal: true })).toBe(true);
    for (const messageType of ['notification', 'auto_comment', 'user_notification']) {
      expect(shouldSkipMessageAutomation({ ...base, messageType })).toBe(true);
    }
  });
});
