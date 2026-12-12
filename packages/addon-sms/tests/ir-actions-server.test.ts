import { describe, expect, test } from 'bun:test';

import {
  generateSmsActionName,
  getSmsActionWarnings,
  isSmsAvailableModel,
  planSmsActionRun,
  shouldResetSmsTemplate,
  smsNameDepends,
  smsWarningDepends,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/ir_actions_server.py:22-90.
// Odoo tests: addons/sms/tests/ has no server-action test; the SMS composer
// tests (test_sms_composer.py) exercise the composer the action creates, not
// this file. The cases derive from the source.

describe('field dependencies (:22-23, :49-55)', () => {
  test('the name depends on the SMS template', () => {
    expect(smsNameDepends(['state'])).toEqual(['state', 'sms_template_id']);
  });

  test('the warnings depend on the model, state and template', () => {
    expect(smsWarningDepends(['name'])).toEqual(['name', 'model_id', 'state', 'sms_template_id']);
  });
});

describe('generateSmsActionName (_generate_action_name, :25-29)', () => {
  test('an SMS action with a template is named after it', () => {
    expect(generateSmsActionName('sms', 'Welcome')).toBe('Send Welcome');
  });

  test('an SMS action without a template falls back to the base name', () => {
    expect(generateSmsActionName('sms', null)).toBeNull();
    expect(generateSmsActionName('sms', '')).toBeNull();
  });

  test('another state falls back to the base name', () => {
    expect(generateSmsActionName('code', 'Welcome')).toBeNull();
  });
});

describe('isSmsAvailableModel (_compute_available_model_ids, :31-38)', () => {
  test('SMS actions are available on non-transient mail-thread models', () => {
    expect(isSmsAvailableModel({ isMailThread: true, transient: false })).toBe(true);
  });

  test('transient models are excluded', () => {
    expect(isSmsAvailableModel({ isMailThread: true, transient: true })).toBe(false);
  });

  test('non mail-thread models are excluded', () => {
    expect(isSmsAvailableModel({ isMailThread: false, transient: false })).toBe(false);
  });
});

describe('shouldResetSmsTemplate (_compute_sms_template_id, :40-47)', () => {
  test('a non-SMS action always resets the template', () => {
    expect(shouldResetSmsTemplate('code', 3, 3)).toBe(true);
  });

  test('an SMS action keeps a template of the same model', () => {
    expect(shouldResetSmsTemplate('sms', 3, 3)).toBe(false);
  });

  test('an SMS action resets a template of another model or no template', () => {
    expect(shouldResetSmsTemplate('sms', 3, 4)).toBe(true);
    expect(shouldResetSmsTemplate('sms', 3, null)).toBe(true);
  });
});

describe('getSmsActionWarnings (_get_warning_messages, :57-71)', () => {
  const base = {
    state: 'sms',
    actionName: 'Send Welcome',
    modelTransient: false,
    modelIsMailThread: true,
    actionModelId: 3,
    hasTemplate: true,
    templateModelId: 3,
  };

  test('no warning when the action is consistent', () => {
    expect(getSmsActionWarnings(base)).toEqual([]);
  });

  test('a non-SMS action has no SMS warning', () => {
    expect(getSmsActionWarnings({ ...base, state: 'code', modelTransient: true })).toEqual([]);
  });

  test('a transient or non mail-thread model warns', () => {
    expect(getSmsActionWarnings({ ...base, modelTransient: true })).toEqual([
      'Sending SMS can only be done on a not transient mail.thread model',
    ]);
    expect(getSmsActionWarnings({ ...base, modelIsMailThread: false })).toEqual([
      'Sending SMS can only be done on a not transient mail.thread model',
    ]);
  });

  test('a template of another model warns with the action name', () => {
    expect(getSmsActionWarnings({ ...base, templateModelId: 4 })).toEqual([
      'SMS template model of Send Welcome does not match action model.',
    ]);
  });

  test('a template without a model warns when the action has one', () => {
    // Odoo tests sms_template_id and its model_id, not the model alone.
    expect(getSmsActionWarnings({ ...base, templateModelId: null })).toEqual([
      'SMS template model of Send Welcome does not match action model.',
    ]);
  });

  test('no template never warns', () => {
    expect(getSmsActionWarnings({ ...base, hasTemplate: false, templateModelId: null })).toEqual(
      [],
    );
  });

  test('both warnings are kept in source order', () => {
    expect(getSmsActionWarnings({ ...base, modelTransient: true, templateModelId: 4 })).toEqual([
      'Sending SMS can only be done on a not transient mail.thread model',
      'SMS template model of Send Welcome does not match action model.',
    ]);
  });
});

describe('planSmsActionRun (_run_action_sms_multi, :73-90)', () => {
  const input = {
    templateId: 9,
    isRecompute: false,
    recordsModel: 'res.partner',
    recordIds: [1, 2],
  };

  test('builds the composer context defaults', () => {
    expect(planSmsActionRun(input)).toEqual({
      default_res_model: 'res.partner',
      default_res_ids: [1, 2],
      default_composition_mode: 'comment',
      default_template_id: 9,
      default_mass_keep_log: true,
    });
  });

  test('does not run without a template or during a recompute', () => {
    expect(planSmsActionRun({ ...input, templateId: null })).toBeNull();
    expect(planSmsActionRun({ ...input, isRecompute: true })).toBeNull();
  });

  test('does not run without records', () => {
    expect(planSmsActionRun({ ...input, recordsModel: null })).toBeNull();
    expect(planSmsActionRun({ ...input, recordIds: [] })).toBeNull();
  });
});
