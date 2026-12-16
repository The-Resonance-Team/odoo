import { describe, expect, test } from 'bun:test';

import { planConfirmationSms, planPreActionDoneHook, selectWarnSmsPickings } from '../index';
import type { ConfirmationSmsPicking, WarnSmsPicking } from '../index';

// Odoo 20 source: odoo-old/addons/stock_sms/models/stock_picking.py
//   _pre_action_done_hook :10-16, _check_warn_sms :18-29,
//   _send_confirmation_email :46-56.
// stock_sms ships no tests; every case derives from the source.

const picking = (overrides: Partial<WarnSmsPicking> = {}): WarnSmsPicking => ({
  id: 1n,
  companyTextValidation: true,
  pickingTypeCode: 'outgoing',
  partnerPhone: '+84 912 345 678',
  companyHasReceivedWarning: false,
  ...overrides,
});

describe('selectWarnSmsPickings (_check_warn_sms, :18-29)', () => {
  test('an outgoing delivery with a phone warns', () => {
    // :21-28: sms text validation, outgoing, phone, not test, no warning yet.
    expect(selectWarnSmsPickings([picking()], false)).toEqual([1n]);
  });

  test('a non-outgoing picking does not warn', () => {
    expect(selectWarnSmsPickings([picking({ pickingTypeCode: 'incoming' })], false)).toEqual([]);
  });

  test('a partner without phone does not warn', () => {
    // :23 partner_id.phone; Odoo False and '' are both falsy.
    expect(selectWarnSmsPickings([picking({ partnerPhone: null })], false)).toEqual([]);
    expect(selectWarnSmsPickings([picking({ partnerPhone: '' })], false)).toEqual([]);
  });

  test('a company without the sms text confirmation does not warn', () => {
    expect(selectWarnSmsPickings([picking({ companyTextValidation: false })], false)).toEqual([]);
  });

  test('a company that already received the warning does not warn', () => {
    // :26 company_id.has_received_warning_stock_sms
    expect(selectWarnSmsPickings([picking({ companyHasReceivedWarning: true })], false)).toEqual(
      [],
    );
  });

  test('no warning runs in test mode', () => {
    // :25 modules.module.current_test
    expect(selectWarnSmsPickings([picking()], true)).toEqual([]);
  });

  test('the selected pickings keep the input order', () => {
    const pickings = [
      picking({ id: 3n }),
      picking({ id: 1n, pickingTypeCode: 'internal' }),
      picking({ id: 2n }),
    ];
    expect(selectWarnSmsPickings(pickings, false)).toEqual([3n, 2n]);
  });
});

describe('planPreActionDoneHook (_pre_action_done_hook, :10-16)', () => {
  test('warn pickings open the wizard', () => {
    // :12-15: res is True, no skip_sms, pickings to warn.
    expect(planPreActionDoneHook([4n, 5n], { superIsTrue: true, skipSms: false })).toEqual({
      openWarnWizard: true,
      pickingIds: [4n, 5n],
    });
  });

  test('a non-True super result is returned unchanged', () => {
    // :12 res is True; a wizard action from super is not True.
    expect(planPreActionDoneHook([4n], { superIsTrue: false, skipSms: false })).toEqual({
      openWarnWizard: false,
      pickingIds: [],
    });
  });

  test('skip_sms disables the warning', () => {
    expect(planPreActionDoneHook([4n], { superIsTrue: true, skipSms: true })).toEqual({
      openWarnWizard: false,
      pickingIds: [],
    });
  });

  test('no warn picking keeps the direct validation', () => {
    expect(planPreActionDoneHook([], { superIsTrue: true, skipSms: false })).toEqual({
      openWarnWizard: false,
      pickingIds: [],
    });
  });

  test('the picking ids are copied', () => {
    const ids = [1n];
    const plan = planPreActionDoneHook(ids, { superIsTrue: true, skipSms: false });
    ids.push(2n);
    expect(plan.pickingIds).toEqual([1n]);
  });
});

describe('planConfirmationSms (_send_confirmation_email, :46-56)', () => {
  const options = { skipSms: false, currentTest: false, installDemo: false };
  const smsPicking = (overrides: Partial<ConfirmationSmsPicking> = {}): ConfirmationSmsPicking => ({
    id: 7n,
    companyTextValidation: true,
    pickingTypeCode: 'outgoing',
    partnerPhone: '+84 912 345 678',
    partnerId: 11n,
    companySmsTemplateId: 21n,
    ...overrides,
  });

  test('an outgoing delivery plans its company template to the partner', () => {
    // :49-56: template from the company, partner_ids, put_in_queue=False.
    expect(planConfirmationSms([smsPicking()], options)).toEqual([
      { pickingId: 7n, templateId: 21n, partnerIds: [11n], putInQueue: false },
    ]);
  });

  test('a company without template keeps the null template', () => {
    // :52 template may be False; _message_sms_with_template then falls back.
    expect(planConfirmationSms([smsPicking({ companySmsTemplateId: null })], options)).toEqual([
      { pickingId: 7n, templateId: null, partnerIds: [11n], putInQueue: false },
    ]);
  });

  test('a picking without partner plans no partner id', () => {
    expect(planConfirmationSms([smsPicking({ partnerId: null })], options)).toEqual([
      { pickingId: 7n, templateId: 21n, partnerIds: [], putInQueue: false },
    ]);
  });

  test('non-outgoing, no phone or no sms confirmation plans nothing', () => {
    // :49 the same filter as the warning.
    expect(planConfirmationSms([smsPicking({ pickingTypeCode: 'incoming' })], options)).toEqual([]);
    expect(planConfirmationSms([smsPicking({ partnerPhone: '' })], options)).toEqual([]);
    expect(planConfirmationSms([smsPicking({ companyTextValidation: false })], options)).toEqual(
      [],
    );
  });

  test('test mode, demo install and skip_sms plan nothing', () => {
    // :48
    expect(planConfirmationSms([smsPicking()], { ...options, currentTest: true })).toEqual([]);
    expect(planConfirmationSms([smsPicking()], { ...options, installDemo: true })).toEqual([]);
    expect(planConfirmationSms([smsPicking()], { ...options, skipSms: true })).toEqual([]);
  });

  test('each matching picking keeps the input order', () => {
    const plans = planConfirmationSms(
      [
        smsPicking({ id: 2n }),
        smsPicking({ id: 1n, pickingTypeCode: 'internal' }),
        smsPicking({ id: 3n }),
      ],
      options,
    );
    expect(plans.map((plan) => plan.pickingId)).toEqual([2n, 3n]);
  });
});
