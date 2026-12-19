import { describe, expect, test } from 'bun:test';

import {
  buildCrmLeadSmsComposerCommentContext,
  buildCrmLeadSmsComposerMassContext,
  planCrmLeadSmsComposerCommentAction,
  planCrmLeadSmsComposerMassAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_sms/views/crm_lead_views.xml.
// crm_lead_act_window_sms_composer_single: :4-16 (context :9-13).
// crm_lead_act_window_sms_composer_multi: :17-28 (context :22-25).
// Odoo tests: crm_sms ships no test for these actions; its only test
// (tests/test_crm_lead.py:12-27) exercises crm.lead phone sanitizing.

describe('buildCrmLeadSmsComposerMassContext (single action context, :9-13)', () => {
  test('mass composition, keep log and the selected lead ids', () => {
    // :10-12: default_composition_mode='mass', default_mass_keep_log=True,
    // default_res_ids=active_ids
    expect(buildCrmLeadSmsComposerMassContext([3, 1, 2])).toEqual({
      default_composition_mode: 'mass',
      default_mass_keep_log: true,
      default_res_ids: [3, 1, 2],
    });
  });

  test('no selected lead gives an empty id list', () => {
    expect(buildCrmLeadSmsComposerMassContext([])).toEqual({
      default_composition_mode: 'mass',
      default_mass_keep_log: true,
      default_res_ids: [],
    });
  });

  test('the ids are copied, not aliased', () => {
    const ids = [7, 8];
    const context = buildCrmLeadSmsComposerMassContext(ids);
    ids.push(9);
    expect(context.default_res_ids).toEqual([7, 8]);
  });
});

describe('buildCrmLeadSmsComposerCommentContext (multi action context, :22-25)', () => {
  test('comment composition on the active lead', () => {
    // :23-24: default_composition_mode='comment', default_res_id=active_id
    expect(buildCrmLeadSmsComposerCommentContext(42)).toEqual({
      default_composition_mode: 'comment',
      default_res_id: 42,
    });
  });
});

describe('planCrmLeadSmsComposerMassAction (single action, :4-16)', () => {
  // :5-8 and :14-15: name 'Send SMS', res_model 'sms.composer',
  // view_mode 'form', target 'new', bound to crm.lead for list,kanban.
  const baseAction = {
    id: 11,
    name: 'Send SMS',
    res_model: 'sms.composer',
    view_mode: 'form',
    target: 'new',
    type: 'ir.actions.act_window',
    binding_model_id: ['crm.model_crm_lead'],
    binding_view_types: 'list,kanban',
  };

  test('the action fields are kept and the context is set', () => {
    expect(planCrmLeadSmsComposerMassAction(baseAction, [5, 6])).toEqual({
      ...baseAction,
      context: {
        default_composition_mode: 'mass',
        default_mass_keep_log: true,
        default_res_ids: [5, 6],
      },
    });
  });

  test('the action context is replaced, not merged', () => {
    const withContext = { ...baseAction, context: { default_res_model: 'crm.lead' } };
    expect(planCrmLeadSmsComposerMassAction(withContext, [1]).context).toEqual({
      default_composition_mode: 'mass',
      default_mass_keep_log: true,
      default_res_ids: [1],
    });
  });

  test('the base action is not mutated', () => {
    const action = { ...baseAction };
    planCrmLeadSmsComposerMassAction(action, [1]);
    expect(action).toEqual(baseAction);
  });
});

describe('planCrmLeadSmsComposerCommentAction (multi action, :17-28)', () => {
  // :18-21 and :26-27: bound to crm.lead for form views.
  const baseAction = {
    id: 12,
    name: 'Send SMS',
    res_model: 'sms.composer',
    view_mode: 'form',
    target: 'new',
    type: 'ir.actions.act_window',
    binding_model_id: ['crm.model_crm_lead'],
    binding_view_types: 'form',
  };

  test('the action fields are kept and the context is set', () => {
    expect(planCrmLeadSmsComposerCommentAction(baseAction, 9)).toEqual({
      ...baseAction,
      context: {
        default_composition_mode: 'comment',
        default_res_id: 9,
      },
    });
  });

  test('the base action is not mutated', () => {
    const action = { ...baseAction };
    planCrmLeadSmsComposerCommentAction(action, 9);
    expect(action).toEqual(baseAction);
  });
});
