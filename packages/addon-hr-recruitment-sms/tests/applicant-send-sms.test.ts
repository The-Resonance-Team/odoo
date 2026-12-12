import { describe, expect, test } from 'bun:test';

import { buildApplicantSendSmsContext, planApplicantSendSmsAction } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_sms/models/hr_applicant.py.
// action_send_sms: :9-16 (context defaults :11-15).
// Odoo tests: hr_recruitment_sms ships none. The composer context keys this
// action sets are exercised by addons/test_mail_sms/tests/test_sms_composer.py
// :338-350 (test_composer_batch_res_ids, default_res_ids) and :406-424
// (test_composer_mass_active_ids, default_composition_mode='mass').

describe('buildApplicantSendSmsContext (action_send_sms context, :11-15)', () => {
  test('mass composition, keep log and the applicant ids', () => {
    // :12-14: default_composition_mode='mass', default_mass_keep_log=True,
    // default_res_ids=self.ids
    expect(buildApplicantSendSmsContext([3, 1, 2])).toEqual({
      default_composition_mode: 'mass',
      default_mass_keep_log: true,
      default_res_ids: [3, 1, 2],
    });
  });

  test('no applicant gives an empty id list', () => {
    expect(buildApplicantSendSmsContext([])).toEqual({
      default_composition_mode: 'mass',
      default_mass_keep_log: true,
      default_res_ids: [],
    });
  });

  test('the ids are copied, not aliased', () => {
    const ids = [7, 8];
    const context = buildApplicantSendSmsContext(ids);
    ids.push(9);
    expect(context.default_res_ids).toEqual([7, 8]);
  });
});

describe('planApplicantSendSmsAction (action_send_sms, :9-16)', () => {
  // :10: res = self.env['ir.actions.act_window']._for_xml_id(
  //     'sms.sms_composer_action_form'). The record is an input:
  // sms/wizard/sms_composer_views.xml:99-104 defines name 'Send SMS',
  // res_model 'sms.composer', view_mode 'form', target 'new'.
  const baseAction = {
    id: 42,
    name: 'Send SMS',
    res_model: 'sms.composer',
    view_mode: 'form',
    target: 'new',
    type: 'ir.actions.act_window',
  };

  test('the action fields are kept and the context is set', () => {
    expect(planApplicantSendSmsAction(baseAction, [5])).toEqual({
      ...baseAction,
      context: {
        default_composition_mode: 'mass',
        default_mass_keep_log: true,
        default_res_ids: [5],
      },
    });
  });

  test('the action context is replaced, not merged', () => {
    // :11: res['context'] = {...} assigns the whole dict.
    const withContext = { ...baseAction, context: { default_res_model: 'hr.applicant' } };
    expect(planApplicantSendSmsAction(withContext, [1]).context).toEqual({
      default_composition_mode: 'mass',
      default_mass_keep_log: true,
      default_res_ids: [1],
    });
  });

  test('the base action is not mutated', () => {
    const action = { ...baseAction };
    planApplicantSendSmsAction(action, [1]);
    expect(action).toEqual(baseAction);
  });
});
