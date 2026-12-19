import { describe, expect, test } from 'bun:test';

import type { SendSmsAction } from '../index';
import {
  checkForSmsComposer,
  NO_PHONE_MESSAGE,
  planSendSmsAction,
  prepareSmsComposerContext,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sms/models/website_visitor.py.
// _check_for_sms_composer :11-15, _prepare_sms_composer_context :17-23,
// action_send_sms :25-40. The addon ships no tests; the partner branch of the
// action is exercised by website_crm_sms/tests/test_website_visitor.py:34-46
// (:42 action, :44 res_model, :45 default_res_model, :46
// default_number_field_name).

describe('checkForSmsComposer (_check_for_sms_composer, :11-15)', () => {
  test('a partner phone opens the composer', () => {
    // :15 return bool(self.partner_id.phone)
    expect(checkForSmsComposer('+1 555-555-5557')).toBe(true);
  });

  test('an empty phone is false', () => {
    // Odoo Char empty value
    expect(checkForSmsComposer('')).toBe(false);
  });

  test('an unset phone (False, null or undefined) is false', () => {
    expect(checkForSmsComposer(false)).toBe(false);
    expect(checkForSmsComposer(null)).toBe(false);
    expect(checkForSmsComposer(undefined)).toBe(false);
  });

  test('a blank string is true, as Python bool of a non-empty string', () => {
    expect(checkForSmsComposer(' ')).toBe(true);
  });
});

describe('prepareSmsComposerContext (_prepare_sms_composer_context, :17-23)', () => {
  test('the composer defaults for a partner', () => {
    // :18-23 the four context keys
    expect(prepareSmsComposerContext(12n)).toEqual({
      default_res_model: 'res.partner',
      default_res_id: 12,
      default_composition_mode: 'comment',
      default_number_field_name: 'phone',
    });
  });

  test('no partner gives Odoo False for the id', () => {
    // :20 self.partner_id.id on an empty recordset is False
    expect(prepareSmsComposerContext(null)).toEqual({
      default_res_model: 'res.partner',
      default_res_id: null,
      default_composition_mode: 'comment',
      default_number_field_name: 'phone',
    });
  });
});

describe('planSendSmsAction (action_send_sms, :25-40)', () => {
  // :33-40 the action dict, with the context of :31-32.
  const action: SendSmsAction = {
    name: 'Send SMS',
    type: 'ir.actions.act_window',
    res_model: 'sms.composer',
    view_mode: 'form',
    context: {
      default_res_model: 'res.partner',
      default_res_id: 12,
      default_composition_mode: 'comment',
      default_number_field_name: 'phone',
    },
    target: 'new',
  };

  test('a visitor with a partner phone gives the composer action', () => {
    const plan = planSendSmsAction({
      visitors: [{ id: 3n, partnerId: 12n, partnerPhone: '+1 555-555-5557' }],
    });
    expect(plan).toEqual({ ok: true, action });
  });

  test('an empty recordset fails ensure_one', () => {
    // :26 self.ensure_one() -> ValueError("Expected singleton: %s" % self)
    expect(planSendSmsAction({ visitors: [] })).toEqual({
      ok: false,
      reason: 'not-singleton',
      message: 'Expected singleton: website.visitor()',
    });
  });

  test('several visitors fail ensure_one with their ids', () => {
    const plan = planSendSmsAction({
      visitors: [
        { id: 3n, partnerId: 12n, partnerPhone: '+1 555-555-5557' },
        { id: 1n, partnerId: null, partnerPhone: false },
      ],
    });
    expect(plan).toEqual({
      ok: false,
      reason: 'not-singleton',
      message: 'Expected singleton: website.visitor(3, 1)',
    });
  });

  test('ensure_one runs before the phone check', () => {
    // :26 precedes :27-28, so two visitors fail as a singleton even without a phone.
    const plan = planSendSmsAction({
      visitors: [
        { id: 1n, partnerId: null, partnerPhone: false },
        { id: 2n, partnerId: null, partnerPhone: false },
      ],
    });
    expect(plan.ok ? null : plan.reason).toBe('not-singleton');
  });

  test('a visitor without a phone raises the UserError message', () => {
    // :27-28
    expect(
      planSendSmsAction({
        visitors: [{ id: 1n, partnerId: null, partnerPhone: false }],
      }),
    ).toEqual({ ok: false, reason: 'no-phone', message: NO_PHONE_MESSAGE });
    expect(NO_PHONE_MESSAGE).toBe(
      'There are no contact and/or no phone or mobile numbers linked to this visitor.',
    );
  });

  test('the env context keys are kept and the composer defaults win', () => {
    // :31-32 dict(self.env.context) then update(**visitor_composer_ctx)
    const envContext = {
      active_id: 7,
      default_res_id: 999,
      default_composition_mode: 'mass',
    };
    const plan = planSendSmsAction({
      visitors: [{ id: 3n, partnerId: 12n, partnerPhone: '+1 555-555-5557' }],
      envContext,
    });
    expect(plan.ok && plan.action.context).toEqual({
      active_id: 7,
      default_res_model: 'res.partner',
      default_res_id: 12,
      default_composition_mode: 'comment',
      default_number_field_name: 'phone',
    });
  });

  test('the env context is copied, not mutated or aliased', () => {
    const envContext = { active_id: 7 };
    const plan = planSendSmsAction({
      visitors: [{ id: 3n, partnerId: 12n, partnerPhone: '+1 555-555-5557' }],
      envContext,
    });
    expect(envContext).toEqual({ active_id: 7 });
    expect(plan.ok && plan.action.context).not.toBe(envContext);
  });
});
