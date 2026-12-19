import { describe, expect, test } from 'bun:test';

import {
  MAIL_ACTION_STATES,
  checkActionServerModel,
  checkMailTrigger,
  checkTimeTrigger,
  checkTriggerState,
  onchangeTriggerWarning,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_automation/models/base_automation.py.

describe('_check_trigger (:155-163)', () => {
  test('a mail trigger needs a mail thread model', () => {
    expect(
      checkMailTrigger({
        trigger: 'on_message_received',
        modelIsMailThread: false,
        modelName: 'res.partner',
      }),
    ).toEqual({ kind: 'mail-trigger-needs-mail-thread', modelName: 'res.partner' });
    expect(
      checkMailTrigger({
        trigger: 'on_message_sent',
        modelIsMailThread: true,
        modelName: 'res.partner',
      }),
    ).toBeNull();
    expect(
      checkMailTrigger({ trigger: 'on_create', modelIsMailThread: false, modelName: 'x' }),
    ).toBeNull();
  });
});

describe('_check_time_trigger (:284-288)', () => {
  test('a time trigger cannot have a negative delay', () => {
    expect(checkTimeTrigger({ trigger: 'on_time', range: -1 })).toEqual({
      kind: 'time-trigger-negative-delay',
    });
    expect(checkTimeTrigger({ trigger: 'on_time_created', range: -1 })).toEqual({
      kind: 'time-trigger-negative-delay',
    });
    expect(checkTimeTrigger({ trigger: 'on_time', range: 0 })).toBeNull();
    expect(checkTimeTrigger({ trigger: 'on_time', range: false })).toBeNull();
    expect(checkTimeTrigger({ trigger: 'on_create', range: -1 })).toBeNull();
  });
});

describe('_check_action_server_model (:259-270)', () => {
  test('every child action must target the rule model', () => {
    expect(
      checkActionServerModel(3, [
        { name: 'A', modelId: 3 },
        { name: 'B', modelId: 4 },
        { name: 'C', modelId: 5 },
      ]),
    ).toEqual({ kind: 'action-model-mismatch', names: ['B', 'C'] });
    expect(checkActionServerModel(3, [{ name: 'A', modelId: 3 }])).toBeNull();
    expect(checkActionServerModel(3, [])).toBeNull();
  });
});

describe('_check_trigger_state (:290-310)', () => {
  test('the mail action states are transcribed', () => {
    expect(MAIL_ACTION_STATES).toEqual(['mail_post', 'followers', 'next_activity']);
  });

  test('a child action with a warning always blocks first', () => {
    expect(
      checkTriggerState('on_change', [
        { name: 'Warned', state: 'code', warning: true },
        { name: 'Other', state: 'object_write', warning: false },
      ]),
    ).toEqual({ kind: 'action-warnings', names: ['Warned'] });
  });

  test('on_change only accepts code actions', () => {
    expect(
      checkTriggerState('on_change', [
        { name: 'Code', state: 'code', warning: false },
        { name: 'Write', state: 'object_write', warning: false },
      ]),
    ).toEqual({ kind: 'on-change-requires-code', names: ['Write'] });
    expect(
      checkTriggerState('on_change', [{ name: 'Code', state: 'code', warning: false }]),
    ).toBeNull();
  });

  test('on_unlink refuses mail, follower and activity actions', () => {
    expect(
      checkTriggerState('on_unlink', [
        { name: 'Send', state: 'mail_post', warning: false },
        { name: 'Follow', state: 'followers', warning: false },
        { name: 'Code', state: 'code', warning: false },
      ]),
    ).toEqual({ kind: 'on-unlink-mail-actions', names: ['Send', 'Follow'] });
    expect(
      checkTriggerState('on_unlink', [{ name: 'Code', state: 'code', warning: false }]),
    ).toBeNull();
  });
});

describe('_onchange_trigger_or_actions (:448-473)', () => {
  test('the same incompatibilities as warnings, on_change first', () => {
    expect(onchangeTriggerWarning('on_change', ['code', 'object_write'])).toEqual({
      kind: 'on-change-requires-code',
    });
    expect(onchangeTriggerWarning('on_unlink', ['mail_post'])).toEqual({
      kind: 'on-unlink-mail-actions',
    });
    // both apply: the on_change warning wins because Odoo returns it first
    expect(onchangeTriggerWarning('on_change', ['mail_post'])).toEqual({
      kind: 'on-change-requires-code',
    });
    expect(onchangeTriggerWarning('on_change', ['code'])).toBeNull();
    expect(onchangeTriggerWarning('on_unlink', ['code'])).toBeNull();
  });
});
