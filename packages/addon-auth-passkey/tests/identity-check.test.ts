import { describe, expect, test } from 'bun:test';

import {
  INCORRECT_PASSKEY_MESSAGE,
  PasskeyError,
  buildPasskeyIdentityCredential,
  checkPasskeyIdentity,
  defaultAuthMethod,
  planUsePasswordAction,
} from '../index';

// Odoo 20 source: models/res_users_identitycheck.py:5-41.
describe('_get_default_auth_method (res_users_identitycheck.py:10-15)', () => {
  test('a passkey user defaults to webauthn', () => {
    expect(defaultAuthMethod(true, 'password')).toBe('webauthn');
    expect(defaultAuthMethod(false, 'password')).toBe('password');
  });
});

describe('_check_identity (res_users_identitycheck.py:17-28)', () => {
  test('builds the credential from the context password', () => {
    expect(buildPasskeyIdentityCredential('secret')).toEqual({
      webauthn_response: 'secret',
      type: 'webauthn',
    });
  });

  test('other auth methods delegate to super', () => {
    expect(
      checkPasskeyIdentity({ authMethod: 'password', password: 'x', checkCredentials: () => {} }),
    ).toBe('delegate');
  });

  test('the webauthn credential is checked', () => {
    const received: unknown[] = [];
    expect(
      checkPasskeyIdentity({
        authMethod: 'webauthn',
        password: 'secret',
        checkCredentials: (credential) => received.push(credential),
      }),
    ).toBe('checked');
    expect(received).toEqual([{ webauthn_response: 'secret', type: 'webauthn' }]);
  });

  test('AccessDenied becomes the UserError message', () => {
    try {
      checkPasskeyIdentity({
        authMethod: 'webauthn',
        password: 'secret',
        checkCredentials: () => {
          throw new PasskeyError('unknown-passkey', 'Unknown passkey');
        },
      });
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(PasskeyError);
      expect((error as PasskeyError).code).toBe('incorrect-passkey');
      expect((error as Error).message).toBe(INCORRECT_PASSKEY_MESSAGE);
    }
  });

  test('other errors are not swallowed', () => {
    expect(() =>
      checkPasskeyIdentity({
        authMethod: 'webauthn',
        password: 'secret',
        checkCredentials: () => {
          throw new TypeError('boom');
        },
      }),
    ).toThrow('boom');
  });
});

describe('action_use_password (res_users_identitycheck.py:30-41)', () => {
  test('switches the wizard to password and reopens the form', () => {
    expect(planUsePasswordAction(5)).toEqual({
      authMethod: 'password',
      password: '',
      action: {
        type: 'ir.actions.act_window',
        res_model: 'res.users.identitycheck',
        res_id: 5,
        name: 'Security Control',
        target: 'new',
        views: [[false, 'form']],
      },
    });
  });
});
