import { describe, expect, test } from 'bun:test';

import {
  base64urlToBytes,
  bytesToBase64url,
  startAuthentication,
  startRegistration,
  verifyPasskeyAuthentication,
  verifyPasskeyRegistration,
  WEBAUTHN_CHALLENGE_KEY,
} from '../index';
import { LOCALHOST_URL, YUBIKEY } from './fixtures';
import { sha256 } from './hash';
import { MapSession } from './session';

// Odoo 20 source: models/auth_passkey_key.py:75-128.
const CHALLENGE = new Uint8Array([1, 2, 3, 4]);

describe('startAuthentication (auth_passkey_key.py:75-83)', () => {
  test('builds options for the base URL host and stores the challenge', () => {
    const session = new MapSession();
    const options = startAuthentication({
      baseUrl: `${LOCALHOST_URL}/web`,
      challenge: CHALLENGE,
      session,
    });
    expect(options.rpId).toBe('localhost');
    expect(options.userVerification).toBe('required');
    expect(options.challenge).toBe(bytesToBase64url(CHALLENGE));
    expect(session.values.get(WEBAUTHN_CHALLENGE_KEY)).toBe(options.challenge);
  });
});

describe('startRegistration (auth_passkey_key.py:99-113)', () => {
  test('uses the Odoo rp name, the user id string and the login', () => {
    const session = new MapSession();
    const options = startRegistration({
      baseUrl: LOCALHOST_URL,
      challenge: CHALLENGE,
      session,
      userId: 2,
      userName: 'admin',
    });
    expect(options.rp).toEqual({ name: 'Odoo', id: 'localhost' });
    expect(options.user).toEqual({ id: 'Mg', name: 'admin', displayName: 'admin' });
    expect(options.authenticatorSelection).toEqual({
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'required',
    });
    expect(session.values.get(WEBAUTHN_CHALLENGE_KEY)).toBe(options.challenge);
  });
});

describe('verifyPasskeyAuthentication (auth_passkey_key.py:85-97)', () => {
  test('pops the challenge and verifies against the allowed origins', () => {
    const session = new MapSession();
    session.set(WEBAUTHN_CHALLENGE_KEY, YUBIKEY.auth.challenge);
    const verified = verifyPasskeyAuthentication({
      auth: YUBIKEY.auth.response,
      publicKey: base64urlToBytes(YUBIKEY.publicKey),
      signCount: 0,
      baseUrl: LOCALHOST_URL,
      session,
      sha256,
      verifySignature: () => true,
    });
    expect(verified.newSignCount).toBe(3);
    expect(session.values.has(WEBAUTHN_CHALLENGE_KEY)).toBe(false);
  });

  test('a missing session challenge is AccessDenied', () => {
    expect(() =>
      verifyPasskeyAuthentication({
        auth: YUBIKEY.auth.response,
        publicKey: base64urlToBytes(YUBIKEY.publicKey),
        signCount: 0,
        baseUrl: LOCALHOST_URL,
        session: new MapSession(),
        sha256,
        verifySignature: () => true,
      }),
    ).toThrow('Cannot find a challenge for this session');
  });
});

describe('verifyPasskeyRegistration (auth_passkey_key.py:115-128)', () => {
  test('pops the challenge and verifies the attestation', () => {
    const session = new MapSession();
    session.set(WEBAUTHN_CHALLENGE_KEY, YUBIKEY.registration.challenge);
    const registrationInner = YUBIKEY.registration.response.response as Record<string, unknown>;
    const verified = verifyPasskeyRegistration({
      registration: YUBIKEY.registration.response,
      baseUrl: LOCALHOST_URL,
      session,
      sha256,
      parseAttestationObject: () => ({
        fmt: 'none',
        authData: base64urlToBytes(registrationInner.authenticatorData as string),
        attestedCredentialData: {
          credentialId: base64urlToBytes(YUBIKEY.credentialIdentifier),
          credentialPublicKey: base64urlToBytes(YUBIKEY.publicKey),
          aaguid: new Uint8Array(16),
          publicKeyAlgorithm: -7,
        },
        attestationStatement: {},
      }),
    });
    expect(verified.fmt).toBe('none');
    expect(verified.signCount).toBe(2);
    expect(session.values.has(WEBAUTHN_CHALLENGE_KEY)).toBe(false);
  });
});
