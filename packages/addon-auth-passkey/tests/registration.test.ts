import { describe, expect, test } from 'bun:test';

import {
  MISSING_REGISTRATION_MESSAGE,
  PasskeyError,
  assertRegistrationProvided,
  base64urlToBytes,
  decodeStoredPublicKey,
  encodeCredentialIdentifier,
  encodeStoredPublicKey,
  planPasskeyCreation,
} from '../index';
import { YUBIKEY } from './fixtures';

// Odoo 20 source: models/auth_passkey_key.py:170-198 (make_key).
describe('passkey creation values (auth_passkey_key.py:170-198)', () => {
  test('the credential identifier is unpadded Base64URL', () => {
    const identifier = encodeCredentialIdentifier(base64urlToBytes(YUBIKEY.credentialIdentifier));
    expect(identifier).toBe(YUBIKEY.credentialIdentifier);
    expect(identifier).not.toContain('=');
  });

  test('the stored public key keeps the Base64 padding', () => {
    const publicKey = encodeStoredPublicKey(base64urlToBytes(YUBIKEY.publicKey));
    expect(publicKey).toBe(YUBIKEY.publicKey);
    expect(publicKey.endsWith('=')).toBe(true);
    expect(decodeStoredPublicKey(publicKey)).toEqual(base64urlToBytes(YUBIKEY.publicKey));
  });

  test('planPasskeyCreation returns the create values and the public key write', () => {
    const plan = planPasskeyCreation({
      name: 'test-yubikey',
      verification: {
        credentialId: base64urlToBytes(YUBIKEY.credentialIdentifier),
        credentialPublicKey: base64urlToBytes(YUBIKEY.publicKey),
      },
    });
    expect(plan.values).toEqual({
      name: 'test-yubikey',
      credentialIdentifier: YUBIKEY.credentialIdentifier,
    });
    expect(plan.publicKey).toBe(YUBIKEY.publicKey);
  });

  test('an empty registration asserts with the Odoo message', () => {
    for (const value of [undefined, null, '', false]) {
      expect(() => assertRegistrationProvided(value)).toThrow(MISSING_REGISTRATION_MESSAGE);
      try {
        assertRegistrationProvided(value);
      } catch (error) {
        expect(error).toBeInstanceOf(PasskeyError);
        expect((error as PasskeyError).code).toBe('missing-registration');
      }
    }
    expect(() => assertRegistrationProvided({ id: 'x' })).not.toThrow();
  });
});
