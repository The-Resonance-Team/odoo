import { describe, expect, test } from 'bun:test';

import {
  buildRegistrationWizardAction,
  buildSenderNameWizardAction,
  extendAccountInfo,
} from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/iap_account.py:9-35.
// Odoo tests: addons/sms/tests/ has no iap.account test; the cases derive
// from the source.

describe('wizard actions (iap_account.py:11-29)', () => {
  test('the registration wizard opens sms.account.phone', () => {
    expect(buildRegistrationWizardAction(7)).toEqual({
      type: 'ir.actions.act_window',
      target: 'new',
      name: 'Register Account',
      view_mode: 'form',
      res_model: 'sms.account.phone',
      context: { default_account_id: 7 },
    });
  });

  test('the sender name wizard opens sms.account.sender', () => {
    expect(buildSenderNameWizardAction(7)).toEqual({
      type: 'ir.actions.act_window',
      target: 'new',
      name: 'Choose your sender name',
      view_mode: 'form',
      res_model: 'sms.account.sender',
      context: { default_account_id: 7 },
    });
  });
});

describe('extendAccountInfo (_get_account_info, iap_account.py:31-35)', () => {
  test('the sms service adds the sender name from the server information', () => {
    expect(extendAccountInfo({ balance: 10 }, 'sms', { sender_name: 'Odoo' })).toEqual({
      balance: 10,
      sender_name: 'Odoo',
    });
  });

  test('a missing sender name is None, as dict.get returns', () => {
    expect(extendAccountInfo({}, 'sms', {})).toEqual({ sender_name: null });
  });

  test('an empty sender name is kept', () => {
    expect(extendAccountInfo({}, 'sms', { sender_name: '' })).toEqual({ sender_name: '' });
  });

  test('another service leaves the account info untouched', () => {
    expect(extendAccountInfo({ balance: 10 }, 'iap', { sender_name: 'Odoo' })).toEqual({
      balance: 10,
    });
  });

  test('the base info is not mutated', () => {
    const base = { balance: 10 };
    extendAccountInfo(base, 'sms', { sender_name: 'Odoo' });
    expect(base).toEqual({ balance: 10 });
  });
});
