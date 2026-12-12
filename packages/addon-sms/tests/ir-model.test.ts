import { describe, expect, test } from 'bun:test';

import {
  isMailThreadSms,
  type MailThreadSmsCandidate,
  planMailThreadSmsSearch,
  smsPotentialFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/ir_model.py:16-40.
// Odoo tests: addons/sms/tests/test_sms_template.py:20 uses the mail-thread,
// non-transient model search that the SMS template access tests rely on;
// res.partner (the test partner) has phone and partner fields. There is no
// direct Odoo test of is_mail_thread_sms; the cases derive from the source.

const model = (overrides: Partial<MailThreadSmsCandidate>): MailThreadSmsCandidate => ({
  id: 1,
  model: 'res.partner',
  isMailThread: true,
  fields: ['name', 'phone', 'mobile', 'email', 'partner_id'],
  partnerFields: ['partner_id'],
  ...overrides,
});

describe('smsPotentialFields (ir_model.py:21, :36)', () => {
  test('phone fields come mobile first, then the partner fields', () => {
    expect(smsPotentialFields(['name', 'phone', 'mobile'], ['partner_id'])).toEqual([
      'mobile',
      'phone',
      'partner_id',
    ]);
  });

  test('a model without phone fields only has the partner fields', () => {
    expect(smsPotentialFields(['name'], ['partner_id'])).toEqual(['partner_id']);
  });
});

describe('isMailThreadSms (_compute_is_mail_thread_sms, :16-25)', () => {
  test('a mail-thread model with a phone field supports SMS', () => {
    expect(isMailThreadSms(model({ fields: ['name', 'phone'] }))).toBe(true);
  });

  test('a mail-thread model with a partner field supports SMS', () => {
    expect(isMailThreadSms(model({ fields: ['name', 'partner_id'] }))).toBe(true);
  });

  test('a mail-thread model with neither is false', () => {
    expect(isMailThreadSms(model({ fields: ['name', 'email'], partnerFields: [] }))).toBe(false);
  });

  test('a non-mail-thread model is false even with phone fields', () => {
    expect(isMailThreadSms(model({ isMailThread: false }))).toBe(false);
  });
});

describe('planMailThreadSmsSearch (_search_is_mail_thread_sms, :27-40)', () => {
  const known = new Set(['res.partner', 'res.company']);

  test('only the in operator is implemented', () => {
    expect(planMailThreadSmsSearch('not in', [model({})], known)).toBeNull();
    expect(planMailThreadSmsSearch('=', [model({})], known)).toBeNull();
  });

  test('keeps known thread models with a phone or partner field', () => {
    expect(
      planMailThreadSmsSearch(
        'in',
        [
          model({ id: 4 }),
          model({ id: 5, model: 'unknown.model' }),
          model({ id: 6, model: 'res.company', fields: ['name'], partnerFields: [] }),
          model({ id: 7, isMailThread: false }),
        ],
        known,
      ),
    ).toEqual(['id', 'in', [4]]);
  });

  test('an empty candidate list gives an empty domain', () => {
    expect(planMailThreadSmsSearch('in', [], known)).toEqual(['id', 'in', []]);
  });
});
