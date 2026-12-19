import { describe, expect, test } from 'bun:test';

import {
  CREATE_PASSKEY_ACTION_NAME,
  RENAME_PASSKEY_ACTION_NAME,
  buildCreatePasskeyAction,
  buildRenamePasskeyAction,
} from '../index';

// Odoo 20 source: models/res_users.py:23-35 and auth_passkey_key.py:149-161.
describe('passkey window actions', () => {
  test('action_create_passkey opens the creation wizard with the registration', () => {
    expect(buildCreatePasskeyAction({ challenge: 'abc' })).toEqual({
      name: CREATE_PASSKEY_ACTION_NAME,
      type: 'ir.actions.act_window',
      res_model: 'auth.passkey.key.create',
      view_mode: 'form',
      target: 'new',
      context: { dialog_size: 'medium', registration: { challenge: 'abc' } },
    });
    expect(CREATE_PASSKEY_ACTION_NAME).toBe('Create Passkey');
  });

  test('action_rename_passkey opens the rename view on one record', () => {
    expect(buildRenamePasskeyAction({ id: 4, viewId: 9 })).toEqual({
      name: RENAME_PASSKEY_ACTION_NAME,
      type: 'ir.actions.act_window',
      res_model: 'auth.passkey.key',
      view_id: 9,
      view_mode: 'form',
      target: 'new',
      res_id: 4,
      context: { dialog_size: 'medium' },
    });
    expect(RENAME_PASSKEY_ACTION_NAME).toBe('Rename Passkey');
  });
});
