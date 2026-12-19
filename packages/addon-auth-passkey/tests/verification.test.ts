import { describe, expect, test } from 'bun:test';

import {
  base64urlToBytes,
  bytesEqual,
  bytesToBase64url,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type ParsedAttestation,
} from '../index';
import {
  ANDROID,
  ANDROID_ORIGIN,
  KEEPASSXC,
  LOCALHOST_URL,
  USER_VERIFICATION,
  USER_VERIFICATION_WITH_UV,
  YUBIKEY,
} from './fixtures';
import { sha256 } from './hash';

// Odoo 20 source: _vendor/webauthn/authentication/verify_authentication_response.py
// and registration/verify_registration_response.py. The crypto hooks are
// fakes; expected flag and sign-count values come from the fixtures.
const authInner = YUBIKEY.auth.response.response as Record<string, unknown>;
const registrationInner = YUBIKEY.registration.response.response as Record<string, unknown>;
const registrationAuthData = base64urlToBytes(registrationInner.authenticatorData as string);

function verifyAuth(overrides: Record<string, unknown> = {}) {
  return verifyAuthenticationResponse({
    credential: YUBIKEY.auth.response,
    expectedChallenge: base64urlToBytes(YUBIKEY.auth.challenge),
    expectedOrigin: LOCALHOST_URL,
    expectedRpId: 'localhost',
    currentSignCount: 0,
    requireUserVerification: true,
    sha256,
    verifySignature: () => true,
    ...overrides,
  });
}

const attestation: ParsedAttestation = {
  fmt: 'none',
  authData: registrationAuthData,
  attestedCredentialData: {
    credentialId: base64urlToBytes(YUBIKEY.credentialIdentifier),
    credentialPublicKey: base64urlToBytes(YUBIKEY.publicKey),
    aaguid: new Uint8Array(16),
    publicKeyAlgorithm: -7,
  },
  attestationStatement: {},
};

function verifyReg(
  overrides: Record<string, unknown> = {},
  parsed: ParsedAttestation = attestation,
) {
  return verifyRegistrationResponse({
    credential: YUBIKEY.registration.response,
    expectedChallenge: base64urlToBytes(YUBIKEY.registration.challenge),
    expectedOrigin: LOCALHOST_URL,
    expectedRpId: 'localhost',
    requireUserVerification: true,
    sha256,
    parseAttestationObject: () => parsed,
    ...overrides,
  });
}

describe('verifyAuthenticationResponse (verify_authentication_response.py:46-183)', () => {
  test('a valid assertion returns the new sign count and credential id', () => {
    const verified = verifyAuth();
    expect(verified.newSignCount).toBe(3);
    expect(bytesEqual(verified.credentialId, base64urlToBytes(YUBIKEY.credentialIdentifier))).toBe(
      true,
    );
    expect(verified.authenticatorData.signCount).toBe(3);
    expect(verified.credentialDeviceType).toBe('single_device');
    expect(verified.credentialBackedUp).toBe(false);
    expect(verified.clientData.origin).toBe(LOCALHOST_URL);
  });

  test('the signature hook receives authenticatorData + sha256(clientDataJSON)', () => {
    let signed: Uint8Array | null = null;
    verifyAuth({
      verifySignature: (input: { data: Uint8Array }) => {
        signed = input.data;
        return true;
      },
    });
    const expected = new Uint8Array([
      ...base64urlToBytes(authInner.authenticatorData as string),
      ...sha256(base64urlToBytes(authInner.clientDataJSON as string)),
    ]);
    expect(signed).not.toBeNull();
    expect(bytesEqual(signed as unknown as Uint8Array, expected)).toBe(true);
  });

  test('a sign count that does not increase is a replay', () => {
    expect(() => verifyAuth({ currentSignCount: 3 })).toThrow(
      'Response sign count of 3 was not greater than current count of 3',
    );
    expect(() => verifyAuth({ currentSignCount: 2 })).not.toThrow();
  });

  test('a zero sign count authenticator is accepted while the stored count is zero', () => {
    const verified = verifyAuth({
      credential: KEEPASSXC.auth.response,
      expectedChallenge: base64urlToBytes(KEEPASSXC.auth.challenge),
      expectedOrigin: 'https://localhost:8888',
      currentSignCount: 0,
    });
    expect(verified.newSignCount).toBe(0);
  });

  test('user verification is required', () => {
    expect(() =>
      verifyAuth({
        credential: USER_VERIFICATION.auth.response,
        expectedChallenge: base64urlToBytes(USER_VERIFICATION.auth.challenge),
      }),
    ).toThrow('User verification is required but user was not verified during authentication');
  });

  test('the UV-enabled replay passes and returns its counter', () => {
    const verified = verifyAuth({
      credential: {
        ...USER_VERIFICATION.auth.response,
        response: {
          ...(USER_VERIFICATION.auth.response.response as Record<string, unknown>),
          authenticatorData: USER_VERIFICATION_WITH_UV.authenticatorData,
          signature: USER_VERIFICATION_WITH_UV.signature,
        },
      },
      expectedChallenge: base64urlToBytes(USER_VERIFICATION.auth.challenge),
      currentSignCount: 14,
    });
    expect(verified.newSignCount).toBe(21);
  });

  test('the Android APK origin is accepted when listed', () => {
    expect(() =>
      verifyAuth({
        credential: ANDROID.auth.response,
        expectedChallenge: base64urlToBytes(ANDROID.auth.challenge),
        expectedOrigin: [LOCALHOST_URL, ANDROID_ORIGIN],
      }),
    ).not.toThrow();
  });

  test('the RP ID hash, challenge, origin and signature are checked', () => {
    expect(() => verifyAuth({ expectedRpId: 'example.com' })).toThrow('Unexpected RP ID hash');
    expect(() => verifyAuth({ expectedChallenge: new TextEncoder().encode('other') })).toThrow(
      'Client data challenge was not expected challenge',
    );
    expect(() => verifyAuth({ expectedOrigin: 'https://elsewhere.example' })).toThrow(
      'Unexpected client data origin "http://localhost:8069", expected "https://elsewhere.example"',
    );
    expect(() => verifyAuth({ verifySignature: () => false })).toThrow(
      'Could not verify authentication signature',
    );
  });

  test('the user-presence flag is required', () => {
    const authData = new Uint8Array(37);
    authData.set(sha256(new TextEncoder().encode('localhost')), 0);
    authData[32] = 0x04; // UV only, no UP
    expect(() =>
      verifyAuth({
        credential: {
          ...YUBIKEY.auth.response,
          response: { ...authInner, authenticatorData: bytesToBase64url(authData) },
        },
      }),
    ).toThrow('User was not present during authentication');
  });
});

describe('verifyRegistrationResponse (verify_registration_response.py:67-288)', () => {
  test('a valid attestation returns the verified registration values', () => {
    const verified = verifyReg();
    expect(bytesEqual(verified.credentialId, base64urlToBytes(YUBIKEY.credentialIdentifier))).toBe(
      true,
    );
    expect(bytesEqual(verified.credentialPublicKey, base64urlToBytes(YUBIKEY.publicKey))).toBe(
      true,
    );
    expect(verified.signCount).toBe(2);
    expect(verified.aaguid).toBe('00000000-0000-0000-0000-000000000000');
    expect(verified.fmt).toBe('none');
    expect(verified.credentialType).toBe('public-key');
    expect(verified.userVerified).toBe(true);
    expect(verified.credentialDeviceType).toBe('single_device');
    expect(verified.credentialBackedUp).toBe(false);
  });

  test('attested credential data, id, public key and AAGUID are required', () => {
    const withAttested = (attestedCredentialData: unknown) =>
      verifyReg({}, { ...attestation, attestedCredentialData: attestedCredentialData as never });
    expect(() => verifyReg({}, { ...attestation, attestedCredentialData: null })).toThrow(
      'Authenticator did not provide attested credential data',
    );
    expect(() =>
      withAttested({ aaguid: new Uint8Array(16), credentialPublicKey: new Uint8Array(1) }),
    ).toThrow('Authenticator did not provide a credential ID');
    expect(() =>
      withAttested({ aaguid: new Uint8Array(16), credentialId: new Uint8Array(1) }),
    ).toThrow('Authenticator did not provide a credential public key');
    expect(() =>
      withAttested({ credentialId: new Uint8Array(1), credentialPublicKey: new Uint8Array(1) }),
    ).toThrow('Authenticator did not provide an AAGUID');
  });

  test('the public key algorithm must be supported', () => {
    expect(() =>
      verifyReg(
        {},
        {
          ...attestation,
          attestedCredentialData: {
            ...attestation.attestedCredentialData,
            publicKeyAlgorithm: -9999,
          },
        },
      ),
    ).toThrow(
      'Unsupported credential public key alg "-9999", expected one of: [-7, -8, -36, -37, -38, -39, -257, -258, -259]',
    );
    expect(() =>
      verifyReg(
        { supportedPublicKeyAlgorithms: [-8] },
        {
          ...attestation,
          attestedCredentialData: { ...attestation.attestedCredentialData, publicKeyAlgorithm: -7 },
        },
      ),
    ).toThrow('Unsupported credential public key alg "-7", expected one of: [-8]');
  });

  test('a none attestation must have an empty statement', () => {
    expect(() =>
      verifyReg({}, { ...attestation, attestationStatement: { sig: new Uint8Array([1]) } }),
    ).toThrow('None attestation had unexpected attestation statement');
  });

  test('other formats need a verifier and a verified statement', () => {
    expect(() => verifyReg({}, { ...attestation, fmt: 'packed' })).toThrow(
      'Unsupported attestation type "packed"',
    );
    expect(() =>
      verifyReg({ verifyAttestation: () => false }, { ...attestation, fmt: 'packed' }),
    ).toThrow('Attestation statement could not be verified');
    expect(() =>
      verifyReg({ verifyAttestation: () => true }, { ...attestation, fmt: 'packed' }),
    ).not.toThrow();
  });

  test('the RP ID hash, user presence and user verification are checked', () => {
    expect(() => verifyReg({ expectedRpId: 'example.com' })).toThrow('Unexpected RP ID hash');
    const authData = new Uint8Array(37);
    authData.set(sha256(new TextEncoder().encode('localhost')), 0);
    authData[32] = 0x04; // UV only, no UP
    expect(() => verifyReg({}, { ...attestation, authData })).toThrow(
      'User was not present during attestation',
    );
    authData[32] = 0x01; // UP only, no UV
    expect(() => verifyReg({}, { ...attestation, authData })).toThrow(
      'User verification is required but user was not verified during attestation',
    );
  });
});
