import { describe, expect, test } from 'bun:test';

import {
  checkForSmsComposer,
  prepareSmsComposerContext,
  type SmsComposerContext,
  type SmsComposerLead,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_crm_sms/models/website_visitor.py
//   _check_for_sms_composer       :10-16
//   _prepare_sms_composer_context :18-28
// Odoo tests: odoo-old/addons/website_crm_sms/tests/test_website_visitor.py
//   test_sms_composer_on_website_visitor_without_partner :21-32
//   test_sms_composer_on_website_visitor_with_partner    :34-46
// In Odoo the visitor mobile is computed from the lead/partner phone by
// website_crm (_compute_email_phone), so the tests pass it explicitly.

const LEAD_PHONE = '+1 555-555-5556';
const PARTNER_PHONE = '+1 555-555-5557';

/** A lead with a phone and neutral confidence values. */
function lead(overrides: Partial<SmsComposerLead> = {}): SmsComposerLead {
  return {
    id: 11,
    phone: LEAD_PHONE,
    type: 'lead',
    active: true,
    stageSequence: 1,
    probability: 10,
    ...overrides,
  };
}

/** website_sms's _prepare_sms_composer_context result for a partner. */
function partnerContext(partnerId = 7): SmsComposerContext {
  return {
    default_res_model: 'res.partner',
    default_res_id: partnerId,
    default_composition_mode: 'comment',
    default_number_field_name: 'phone',
  };
}

describe('checkForSmsComposer (_check_for_sms_composer, :10-16)', () => {
  test('the super check alone opens the composer', () => {
    // :11: check = super()._check_for_sms_composer()
    expect(checkForSmsComposer({ superCheck: true, mobile: false, leads: [] })).toBe(true);
  });

  test('no super check and no lead stays closed', () => {
    expect(checkForSmsComposer({ superCheck: false, mobile: LEAD_PHONE, leads: [] })).toBe(false);
  });

  test('a lead whose phone matches the visitor mobile opens the composer', () => {
    // :12-15: filtered by phone, sorted, tested for emptiness.
    expect(checkForSmsComposer({ superCheck: false, mobile: LEAD_PHONE, leads: [lead()] })).toBe(
      true,
    );
  });

  test('a lead with another phone does not open it', () => {
    expect(
      checkForSmsComposer({
        superCheck: false,
        mobile: PARTNER_PHONE,
        leads: [lead()],
      }),
    ).toBe(false);
  });

  test('an inactive matching lead still opens it', () => {
    // The confidence order does not filter; only the phone match does.
    expect(
      checkForSmsComposer({
        superCheck: false,
        mobile: LEAD_PHONE,
        leads: [lead({ active: false })],
      }),
    ).toBe(true);
  });
});

describe('prepareSmsComposerContext (_prepare_sms_composer_context, :18-28)', () => {
  test('without a partner the matching lead becomes the target', () => {
    // Ports test_sms_composer_on_website_visitor_without_partner (:21-32):
    // default_res_model 'crm.lead' and number_field_name 'phone' (:24-26).
    expect(
      prepareSmsComposerContext({
        partnerId: false,
        mobile: LEAD_PHONE,
        leads: [lead()],
        fallbackContext: partnerContext(),
      }),
    ).toEqual({
      default_res_model: 'crm.lead',
      default_res_id: 11,
      number_field_name: 'phone',
    });
  });

  test('with a partner the super context is kept', () => {
    // Ports test_sms_composer_on_website_visitor_with_partner (:34-46):
    // default_res_model 'res.partner' and default_number_field_name 'phone'.
    const fallback = partnerContext();
    expect(
      prepareSmsComposerContext({
        partnerId: 7,
        mobile: PARTNER_PHONE,
        leads: [lead()],
        fallbackContext: fallback,
      }),
    ).toBe(fallback);
  });

  test('without a matching lead the super context is kept', () => {
    const fallback = partnerContext();
    expect(
      prepareSmsComposerContext({
        partnerId: false,
        mobile: PARTNER_PHONE,
        leads: [lead()],
        fallbackContext: fallback,
      }),
    ).toBe(fallback);
  });

  test('the most confident matching lead is the target', () => {
    // :20-22: sorted by confidence, then [0].
    const context = prepareSmsComposerContext({
      partnerId: false,
      mobile: LEAD_PHONE,
      leads: [
        lead({ id: 11, probability: 5 }),
        lead({ id: 12, type: 'opportunity', probability: 50 }),
      ],
      fallbackContext: partnerContext(),
    });
    expect(context.default_res_id).toBe(12);
  });

  test('a more confident lead with another phone is ignored', () => {
    const context = prepareSmsComposerContext({
      partnerId: false,
      mobile: LEAD_PHONE,
      leads: [
        lead({ id: 11, probability: 5 }),
        lead({ id: 12, type: 'opportunity', phone: PARTNER_PHONE }),
      ],
      fallbackContext: partnerContext(),
    });
    expect(context.default_res_id).toBe(11);
  });

  test('the lead context carries no super defaults', () => {
    // :23-27 returns a new dict without default_composition_mode or
    // default_number_field_name.
    const context = prepareSmsComposerContext({
      partnerId: false,
      mobile: LEAD_PHONE,
      leads: [lead()],
      fallbackContext: partnerContext(),
    });
    expect(context.default_composition_mode).toBeUndefined();
    expect(context.default_number_field_name).toBeUndefined();
  });

  test('the fallback context is not mutated', () => {
    const fallback = partnerContext();
    const before = { ...fallback };
    prepareSmsComposerContext({
      partnerId: false,
      mobile: LEAD_PHONE,
      leads: [lead()],
      fallbackContext: fallback,
    });
    expect(fallback).toEqual(before);
  });
});
