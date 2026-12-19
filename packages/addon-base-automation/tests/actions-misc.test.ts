import { describe, expect, test } from 'bun:test';

import {
  AUTOMATION_ACTION_USAGE,
  AUTOMATION_CHILD_LEAF,
  AUTOMATION_WARNING_DEPENDS,
  PATCHED_METHOD_NAMES,
  automationModelMismatchWarning,
  automationWarningDepends,
  computeAutomationUrl,
  computeAvailableModelIds,
  extractDomainFieldNames,
  getChildrenDomain,
  jobLogLevel,
  openAutomationAction,
} from '../index';

// Odoo 20 sources: odoo-old/addons/base_automation/models/ir_actions_server.py
// and base_automation.py.

describe('ir.actions.server extensions (ir_actions_server.py)', () => {
  test('the automation usage and warning dependencies', () => {
    expect(AUTOMATION_ACTION_USAGE).toBe('base_automation');
    expect(AUTOMATION_WARNING_DEPENDS).toEqual(['model_id', 'base_automation_id']);
    expect(automationWarningDepends(['usage'])).toEqual([
      'usage',
      'model_id',
      'base_automation_id',
    ]);
  });

  test('_get_warning_messages (:26-38): a model mismatch warns', () => {
    expect(
      automationModelMismatchWarning({
        baseAutomationId: 5,
        modelId: 1,
        ruleModelId: 2,
        actionName: 'Action',
        ruleName: 'Rule',
      }),
    ).toEqual({ kind: 'action-model-mismatch', actionName: 'Action', ruleName: 'Rule' });
    expect(
      automationModelMismatchWarning({
        baseAutomationId: 5,
        modelId: 2,
        ruleModelId: 2,
        actionName: 'Action',
        ruleName: 'Rule',
      }),
    ).toBeNull();
    expect(
      automationModelMismatchWarning({
        baseAutomationId: false,
        modelId: 1,
        ruleModelId: 2,
        actionName: 'Action',
        ruleName: 'Rule',
      }),
    ).toBeNull();
  });

  test('_get_children_domain (:40-43) excludes automation actions', () => {
    expect(AUTOMATION_CHILD_LEAF).toEqual(['base_automation_id', '=', false]);
    expect(getChildrenDomain([['model_id', '=', 1]])).toEqual([
      ['model_id', '=', 1],
      ['base_automation_id', '=', false],
    ]);
  });

  test('_compute_available_model_ids (:45-52) narrows rule-based actions', () => {
    expect(
      computeAvailableModelIds({ superModelIds: [1, 2, 3], usage: 'other', ruleModelId: 2 }),
    ).toEqual([1, 2, 3]);
    expect(
      computeAvailableModelIds({
        superModelIds: [1, 2, 3],
        usage: 'base_automation',
        ruleModelId: 2,
      }),
    ).toEqual([2]);
    expect(
      computeAvailableModelIds({ superModelIds: [1, 2], usage: 'base_automation', ruleModelId: 3 }),
    ).toEqual([]);
    expect(
      computeAvailableModelIds({
        superModelIds: [1, 2],
        usage: 'base_automation',
        ruleModelId: false,
      }),
    ).toEqual([]);
  });

  test('action_open_automation (:63-71) opens the rule', () => {
    expect(openAutomationAction('base.automation', 9)).toEqual({
      type: 'ir.actions.act_window',
      target: 'current',
      views: [[false, 'form']],
      resModel: 'base.automation',
      resId: 9,
    });
  });
});

describe('_compute_url (base_automation.py:272-278)', () => {
  test('the webhook URL exists only for on_webhook', () => {
    expect(
      computeAutomationUrl({
        trigger: 'on_webhook',
        baseUrl: 'https://example.com',
        webhookUuid: 'abc',
      }),
    ).toBe('https://example.com/web/hook/abc');
    expect(
      computeAutomationUrl({
        trigger: 'on_create',
        baseUrl: 'https://example.com',
        webhookUuid: 'abc',
      }),
    ).toBe('');
  });
});

describe('job_log_level (:34-38)', () => {
  test('the level thresholds are exact', () => {
    expect(jobLogLevel('failed', 0)).toBe('error');
    expect(jobLogLevel('done', 2)).toBe('warning');
    expect(jobLogLevel('done', 1)).toBe('info');
    expect(jobLogLevel('done', 0.5)).toBe('info');
    expect(jobLogLevel('done', 0.1)).toBe('debug');
    expect(jobLogLevel('done', 0)).toBe('debug');
  });
});

describe('DOMAIN_FIELDS_RE (:23-31)', () => {
  test('captures the head field of each domain triplet', () => {
    expect(extractDomainFieldNames("[('name', '=', 'x')]")).toEqual(['name']);
    expect(
      extractDomainFieldNames("['&', ('partner_id', 'ilike', 'a'), ('stage_id', '=', 1)]"),
    ).toEqual(['partner_id', 'stage_id']);
    expect(extractDomainFieldNames("[('partner_id.name', 'ilike', 'a')]")).toEqual(['partner_id']);
    expect(extractDomainFieldNames('[]')).toEqual([]);
    expect(extractDomainFieldNames("[('name',)]")).toEqual([]);
  });
});

describe('_unregister_hook names (:1057-1065)', () => {
  test('the patched method list is transcribed', () => {
    expect(PATCHED_METHOD_NAMES).toEqual([
      'create',
      'write',
      '_compute_field_value',
      'unlink',
      '_onchange_methods',
      'message_post',
    ]);
  });
});
