import { describe, expect, test } from 'bun:test';

import {
  PasskeyError,
  base64urlToBytes,
  bytesEqual,
  parseAuthenticationCredentialJson,
  parseRegistrationCredentialJson,
  utf8Encode,
} from '../index';
import { YUBIKEY } from './fixtures';

// Odoo 20 source: _vendor/webauthn/helpers/parse_authentication_credential_json.py
// and parse_registration_credential_json.py.
const authResponse = YUBIKEY.auth.response as Record<string, unknown>;
const authInner = authResponse.response as Record<string, unknown>;
const registrationResponse = YUBIKEY.registration.response as Record<string, unknown>;
const registrationInner = registrationResponse.response as Record<string, unknown>;

describe('parseAuthenticationCredentialJson (parse_authentication_credential_json.py:15-100)', () => {
  test('parses the yubikey assertion', () => {
    const credential = parseAuthenticationCredentialJson(authResponse);
    expect(credential.id).toBe(YUBIKEY.credentialIdentifier);
    expect(bytesEqual(credential.rawId, base64urlToBytes(YUBIKEY.credentialIdentifier))).toBe(true);
    expect(credential.type).toBe('public-key');
    expect(credential.authenticatorAttachment).toBe('cross-platform');
    expect(bytesEqual(credential.response.userHandle as Uint8Array, utf8Encode('2'))).toBe(true);
    expect(credential.response.clientDataJSON.length).toBeGreaterThan(0);
    expect(credential.response.signature.length).toBeGreaterThan(0);
  });

  test('accepts a JSON string', () => {
    expect(parseAuthenticationCredentialJson(JSON.stringify(authResponse)).id).toBe(
      YUBIKEY.credentialIdentifier,
    );
  });

  test('userHandle "Ng" decodes to the ASCII "6"', () => {
    const credential = parseAuthenticationCredentialJson({
      ...authResponse,
      response: { ...authInner, userHandle: 'Ng' },
    });
    expect([...(credential.response.userHandle as Uint8Array)]).toEqual([0x36]);
  });

  test('a missing userHandle is null', () => {
    const { userHandle: _ignored, ...withoutUserHandle } = authInner;
    expect(
      parseAuthenticationCredentialJson({ ...authResponse, response: withoutUserHandle }).response
        .userHandle,
    ).toBeNull();
  });

  test('required fields produce the Odoo messages', () => {
    expect(() => parseAuthenticationCredentialJson({})).toThrow('Credential missing required id');
    expect(() => parseAuthenticationCredentialJson({ id: 'x' })).toThrow(
      'Credential missing required rawId',
    );
    expect(() => parseAuthenticationCredentialJson({ id: 'x', rawId: 'x' })).toThrow(
      'Credential missing required response',
    );
    const response = { id: 'x', rawId: 'x', response: {} };
    expect(() => parseAuthenticationCredentialJson(response)).toThrow(
      'Credential response missing required clientDataJSON',
    );
    expect(() =>
      parseAuthenticationCredentialJson({ ...response, response: { clientDataJSON: 'x' } }),
    ).toThrow('Credential response missing required authenticatorData');
    expect(() =>
      parseAuthenticationCredentialJson({
        ...response,
        response: { clientDataJSON: 'x', authenticatorData: 'x' },
      }),
    ).toThrow('Credential response missing required signature');
  });

  test('an unexpected type, userHandle or attachment is rejected', () => {
    expect(() => parseAuthenticationCredentialJson({ ...authResponse, type: 'password' })).toThrow(
      'Credential had unexpected type',
    );
    expect(() =>
      parseAuthenticationCredentialJson({
        ...authResponse,
        response: { ...authInner, userHandle: 42 },
      }),
    ).toThrow('Credential response had unexpected userHandle');
    expect(() =>
      parseAuthenticationCredentialJson({ ...authResponse, authenticatorAttachment: 'usb' }),
    ).toThrow('Credential had unexpected authenticatorAttachment');
  });

  test('invalid JSON and non-objects are structure errors', () => {
    expect(() => parseAuthenticationCredentialJson('not json')).toThrow(
      'Unable to decode credential as JSON',
    );
    expect(() =>
      parseAuthenticationCredentialJson([] as unknown as Record<string, unknown>),
    ).toThrow('Credential was not a JSON object');
  });

  test('a bad rawId becomes a parse failure', () => {
    try {
      parseAuthenticationCredentialJson({ ...authResponse, rawId: 'a' });
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(PasskeyError);
      expect((error as PasskeyError).code).toBe('invalid-authentication-response');
      expect((error as Error).message).toBe(
        'Could not parse authentication credential from JSON data',
      );
    }
  });
});

describe('parseRegistrationCredentialJson (parse_registration_credential_json.py:16-97)', () => {
  test('parses the yubikey attestation and its transports', () => {
    const credential = parseRegistrationCredentialJson(registrationResponse);
    expect(credential.id).toBe(YUBIKEY.credentialIdentifier);
    expect(credential.response.transports).toEqual(['nfc', 'usb']);
    expect(credential.response.attestationObject.length).toBeGreaterThan(0);
    expect(credential.authenticatorAttachment).toBe('cross-platform');
  });

  test('unknown transports are dropped', () => {
    const credential = parseRegistrationCredentialJson({
      ...registrationResponse,
      response: { ...registrationInner, transports: ['usb', 'telepathy', 42] },
    });
    expect(credential.response.transports).toEqual(['usb']);
  });

  test('a non-list transports value is null', () => {
    const credential = parseRegistrationCredentialJson({
      ...registrationResponse,
      response: { ...registrationInner, transports: 'usb' },
    });
    expect(credential.response.transports).toBeNull();
  });

  test('required attestation fields produce the Odoo messages', () => {
    expect(() =>
      parseRegistrationCredentialJson({ ...registrationResponse, response: {} }),
    ).toThrow('Credential response missing required clientDataJSON');
    expect(() =>
      parseRegistrationCredentialJson({
        ...registrationResponse,
        response: { clientDataJSON: 'x' },
      }),
    ).toThrow('Credential response missing required attestationObject');
  });
});
