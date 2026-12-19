import { describe, expect, test } from 'bun:test';

import {
  PasskeyError,
  UNKNOWN_PASSKEY_MESSAGE,
  checkPasskeyCredentials,
  parseWebauthnCredentialResponse,
  resolvePasskeyLogin,
} from '../index';
import { YUBIKEY } from './fixtures';

// Odoo 20 source: models/res_users.py:37-76.
const credential = {
  type: 'webauthn',
  webauthn_response: JSON.stringify(YUBIKEY.auth.response),
};

describe('parseWebauthnCredentialResponse (res_users.py:39, 54)', () => {
  test('parses only webauthn credentials', () => {
    expect(parseWebauthnCredentialResponse({ type: 'password' })).toBeNull();
    expect(parseWebauthnCredentialResponse(credential)).toEqual(
      YUBIKEY.auth.response as Record<string, unknown>,
    );
  });

  test('invalid JSON is a structure error', () => {
    expect(() =>
      parseWebauthnCredentialResponse({ type: 'webauthn', webauthn_response: 'not json' }),
    ).toThrow('Unable to decode credential as JSON');
  });

  test('a JSON non-object is rejected', () => {
    expect(() =>
      parseWebauthnCredentialResponse({ type: 'webauthn', webauthn_response: '[1,2]' }),
    ).toThrow('Credential was not a JSON object');
  });
});

describe('resolvePasskeyLogin (res_users.py:37-50)', () => {
  test('other credential types delegate to super', () => {
    expect(resolvePasskeyLogin({ type: 'password' }, () => 'admin')).toBeNull();
  });

  test('the credential identifier resolves the login', () => {
    const resolved = resolvePasskeyLogin(credential, (identifier) => {
      expect(identifier).toBe(YUBIKEY.credentialIdentifier);
      return 'admin';
    });
    expect(resolved).not.toBeNull();
    expect(resolved?.login).toBe('admin');
    expect(resolved?.type).toBe('webauthn');
  });

  test('an unknown passkey raises AccessDenied with the Odoo message', () => {
    expect(() => resolvePasskeyLogin(credential, () => null)).toThrow(UNKNOWN_PASSKEY_MESSAGE);
  });
});

describe('checkPasskeyCredentials (res_users.py:52-76)', () => {
  const base = { credential, uid: 7 };

  test('other credential types delegate to super', () => {
    expect(
      checkPasskeyCredentials({
        ...base,
        credential: { type: 'password' },
        findPasskey: () => null,
        verify: () => 0,
      }),
    ).toEqual({ kind: 'delegate' });
  });

  test('a known passkey verifies and returns the auth dict and new sign count', () => {
    const calls: unknown[] = [];
    const result = checkPasskeyCredentials({
      ...base,
      findPasskey: (uid, identifier) => {
        expect(uid).toBe(7);
        expect(identifier).toBe(YUBIKEY.credentialIdentifier);
        return { publicKey: YUBIKEY.publicKey, signCount: 2 };
      },
      verify: (input) => {
        calls.push(input);
        return 3;
      },
    });
    expect(result).toEqual({
      kind: 'passkey',
      uid: 7,
      authMethod: 'passkey',
      mfa: 'skip',
      newSignCount: 3,
    });
    expect(calls).toEqual([
      {
        auth: YUBIKEY.auth.response as Record<string, unknown>,
        publicKey: YUBIKEY.publicKey,
        signCount: 2,
      },
    ]);
  });

  test('an unknown passkey raises AccessDenied', () => {
    expect(() =>
      checkPasskeyCredentials({ ...base, findPasskey: () => null, verify: () => 0 }),
    ).toThrow(UNKNOWN_PASSKEY_MESSAGE);
  });

  test('a failed verification propagates the webauthn message', () => {
    try {
      checkPasskeyCredentials({
        ...base,
        findPasskey: () => ({ publicKey: 'key', signCount: 0 }),
        verify: () => {
          throw new PasskeyError(
            'invalid-authentication-response',
            'Could not verify authentication signature',
          );
        },
      });
      throw new Error('should have thrown');
    } catch (error) {
      expect((error as Error).message).toBe('Could not verify authentication signature');
    }
  });
});
