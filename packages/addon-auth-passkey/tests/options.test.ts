import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS,
  DEFAULT_TIMEOUT_MS,
  buildAuthenticationOptions,
  buildRegistrationOptions,
  bytesToBase64url,
  utf8Encode,
} from '../index';

// Odoo 20 source: _vendor/webauthn/authentication/generate_authentication_options.py,
// registration/generate_registration_options.py and helpers/options_to_json.py.
const CHALLENGE = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
const CHALLENGE_B64 = 'AQIDBA';

describe('buildAuthenticationOptions (generate_authentication_options.py:13-53)', () => {
  test('defaults: 60s timeout, no credentials, preferred user verification', () => {
    expect(buildAuthenticationOptions({ rpId: 'localhost', challenge: CHALLENGE })).toEqual({
      challenge: CHALLENGE_B64,
      timeout: 60000,
      rpId: 'localhost',
      allowCredentials: [],
      userVerification: 'preferred',
    });
  });

  test('Odoo requires user verification (auth_passkey_key.py:78-81)', () => {
    expect(
      buildAuthenticationOptions({
        rpId: 'localhost',
        challenge: CHALLENGE,
        userVerification: 'required',
      }).userVerification,
    ).toBe('required');
  });

  test('credential descriptors are Base64URL-encoded and keep known transports', () => {
    const options = buildAuthenticationOptions({
      rpId: 'localhost',
      challenge: CHALLENGE,
      allowCredentials: [
        { id: new Uint8Array([0x32]), transports: ['usb', 'internal'] },
        { id: new Uint8Array([0x36]) },
      ],
    });
    expect(options.allowCredentials).toEqual([
      { id: 'Mg', type: 'public-key', transports: ['usb', 'internal'] },
      { id: 'Ng', type: 'public-key' },
    ]);
  });

  test('an empty rp id is a ValueError', () => {
    expect(() => buildAuthenticationOptions({ rpId: '', challenge: CHALLENGE })).toThrow(
      'rp_id cannot be an empty string',
    );
  });
});

describe('buildRegistrationOptions (generate_registration_options.py:66-190)', () => {
  const base = {
    rpId: 'localhost',
    rpName: 'Odoo',
    userName: 'admin',
    userId: utf8Encode('2'),
    challenge: CHALLENGE,
  };

  test('defaults mirror generate_registration_options and options_to_json', () => {
    const options = buildRegistrationOptions(base);
    expect(options).toEqual({
      rp: { name: 'Odoo', id: 'localhost' },
      user: { id: 'Mg', name: 'admin', displayName: 'admin' },
      challenge: CHALLENGE_B64,
      pubKeyCredParams: DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS.map((alg) => ({
        type: 'public-key',
        alg,
      })),
      timeout: DEFAULT_TIMEOUT_MS,
      excludeCredentials: [],
      attestation: 'none',
    });
    expect(options.pubKeyCredParams.map((param) => param.alg)).toEqual([
      -7, -8, -36, -37, -38, -39, -257, -258, -259,
    ]);
  });

  test('Odoo selection: resident key required implies requireResidentKey (auth_passkey_key.py:107-110)', () => {
    const options = buildRegistrationOptions({
      ...base,
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    expect(options.authenticatorSelection).toEqual({
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'required',
    });
  });

  test('an explicit requireResidentKey is kept and attachment is optional', () => {
    const options = buildRegistrationOptions({
      ...base,
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'preferred',
        requireResidentKey: true,
        userVerification: 'discouraged',
      },
    });
    expect(options.authenticatorSelection).toEqual({
      authenticatorAttachment: 'platform',
      residentKey: 'preferred',
      requireResidentKey: true,
      userVerification: 'discouraged',
    });
    expect(
      buildRegistrationOptions({
        ...base,
        authenticatorSelection: { residentKey: 'discouraged' },
      }).authenticatorSelection,
    ).toEqual({ residentKey: 'discouraged', requireResidentKey: false });
  });

  test('explicit user display name and algorithms override the defaults', () => {
    const options = buildRegistrationOptions({
      ...base,
      userDisplayName: 'Administrator',
      supportedPublicKeyAlgorithms: [-7],
    });
    expect(options.user.displayName).toBe('Administrator');
    expect(options.pubKeyCredParams).toEqual([{ type: 'public-key', alg: -7 }]);
  });

  test('empty required values are ValueErrors', () => {
    expect(() => buildRegistrationOptions({ ...base, rpId: '' })).toThrow(
      'rp_id cannot be an empty string',
    );
    expect(() => buildRegistrationOptions({ ...base, rpName: '' })).toThrow(
      'rp_name cannot be an empty string',
    );
    expect(() => buildRegistrationOptions({ ...base, userName: '' })).toThrow(
      'user_name cannot be an empty string',
    );
  });

  test('the challenge is the Base64URL of the caller bytes', () => {
    expect(buildRegistrationOptions(base).challenge).toBe(bytesToBase64url(CHALLENGE));
  });
});
