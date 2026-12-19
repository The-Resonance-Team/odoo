import { describe, expect, test } from 'bun:test';

import {
  PasskeyError,
  base64urlToBytes,
  bytesEqual,
  checkClientData,
  parseClientDataJson,
  utf8Encode,
} from '../index';
import { ANDROID, ANDROID_ORIGIN, KEEPASSXC, LOCALHOST_URL, YUBIKEY } from './fixtures';

// Odoo 20 source: _vendor/webauthn/helpers/parse_client_data_json.py.
const yubikeyClientData = YUBIKEY.auth.response.response as { clientDataJSON: string };
const keepassxcClientData = KEEPASSXC.auth.response.response as { clientDataJSON: string };
const androidClientData = ANDROID.auth.response.response as { clientDataJSON: string };

describe('parseClientDataJson (parse_client_data_json.py:11-65)', () => {
  test('decodes the yubikey client data and its challenge', () => {
    const clientData = parseClientDataJson(base64urlToBytes(yubikeyClientData.clientDataJSON));
    expect(clientData.type).toBe('webauthn.get');
    expect(clientData.origin).toBe(LOCALHOST_URL);
    expect(clientData.crossOrigin).toBe(false);
    expect(bytesEqual(clientData.challenge, base64urlToBytes(YUBIKEY.auth.challenge))).toBe(true);
  });

  test('accepts a JSON string as well as bytes', () => {
    const text = new TextDecoder().decode(base64urlToBytes(keepassxcClientData.clientDataJSON));
    expect(parseClientDataJson(text).origin).toBe('https://localhost:8888');
  });

  test('keeps the Android origin', () => {
    expect(parseClientDataJson(base64urlToBytes(androidClientData.clientDataJSON)).origin).toBe(
      ANDROID_ORIGIN,
    );
  });

  test('requires type, challenge and origin', () => {
    expect(() => parseClientDataJson('{"type":"webauthn.get"}')).toThrow(
      'client_data_json missing required property "challenge"',
    );
    expect(() => parseClientDataJson('{"type":"webauthn.get","challenge":"Mg"}')).toThrow(
      'client_data_json missing required property "origin"',
    );
    expect(() => parseClientDataJson('{"challenge":"Mg","origin":"x"}')).toThrow(
      'client_data_json missing required property "type"',
    );
  });

  test('invalid JSON is an InvalidJSONStructure message', () => {
    expect(() => parseClientDataJson('not json')).toThrow(
      'Unable to decode client_data_json bytes as JSON',
    );
  });

  test('token binding is kept only for the known statuses', () => {
    const base = '{"type":"webauthn.get","challenge":"Mg","origin":"x"';
    expect(
      parseClientDataJson(`${base},"tokenBinding":{"status":"present","id":"abc"}}`).tokenBinding,
    ).toEqual({
      status: 'present',
      id: 'abc',
    });
    expect(
      parseClientDataJson(`${base},"tokenBinding":{"status":"supported"}}`).tokenBinding,
    ).toEqual({
      status: 'supported',
    });
    expect(
      parseClientDataJson(`${base},"tokenBinding":{"status":"bogus"}}`).tokenBinding,
    ).toBeUndefined();
    expect(parseClientDataJson(`${base},"tokenBinding":"present"}`).tokenBinding).toBeUndefined();
    expect(() => parseClientDataJson(`${base},"tokenBinding":{}}`)).toThrow(
      'token_binding missing required property "status"',
    );
  });

  test('crossOrigin uses Python truthiness', () => {
    expect(
      parseClientDataJson('{"type":"t","challenge":"Mg","origin":"x","crossOrigin":0}').crossOrigin,
    ).toBe(false);
    expect(
      parseClientDataJson('{"type":"t","challenge":"Mg","origin":"x","crossOrigin":[]}')
        .crossOrigin,
    ).toBe(false);
    expect(
      parseClientDataJson('{"type":"t","challenge":"Mg","origin":"x","crossOrigin":[1]}')
        .crossOrigin,
    ).toBe(true);
  });
});

describe('checkClientData (verify_authentication_response.py:99-127)', () => {
  const clientData = parseClientDataJson(base64urlToBytes(yubikeyClientData.clientDataJSON));
  const expectedChallenge = base64urlToBytes(YUBIKEY.auth.challenge);

  test('accepts the matching type, challenge and origin', () => {
    expect(() =>
      checkClientData(clientData, {
        expectedChallenge,
        expectedOrigin: LOCALHOST_URL,
        expectedType: 'webauthn.get',
      }),
    ).not.toThrow();
  });

  test('rejects the wrong ceremony type', () => {
    expect(() =>
      checkClientData(clientData, {
        expectedChallenge,
        expectedOrigin: LOCALHOST_URL,
        expectedType: 'webauthn.create',
      }),
    ).toThrow('Unexpected client data type "webauthn.get", expected "webauthn.create"');
  });

  test('rejects another challenge', () => {
    expect(() =>
      checkClientData(clientData, {
        expectedChallenge: utf8Encode('other'),
        expectedOrigin: LOCALHOST_URL,
        expectedType: 'webauthn.get',
      }),
    ).toThrow('Client data challenge was not expected challenge');
  });

  test('rejects an origin outside the string or list expectation', () => {
    expect(() =>
      checkClientData(clientData, {
        expectedChallenge,
        expectedOrigin: 'https://elsewhere.example',
        expectedType: 'webauthn.get',
      }),
    ).toThrow(
      'Unexpected client data origin "http://localhost:8069", expected "https://elsewhere.example"',
    );
    expect(() =>
      checkClientData(clientData, {
        expectedChallenge,
        expectedOrigin: ['https://a.example', 'https://b.example'],
        expectedType: 'webauthn.get',
      }),
    ).toThrow(
      `Unexpected client data origin "http://localhost:8069", expected one of ['https://a.example', 'https://b.example']`,
    );
    expect(() =>
      checkClientData(clientData, {
        expectedChallenge,
        expectedOrigin: [LOCALHOST_URL, ANDROID_ORIGIN],
        expectedType: 'webauthn.get',
      }),
    ).not.toThrow();
  });

  test('rejects an unexpected token binding status', () => {
    expect(() =>
      checkClientData(
        { ...clientData, tokenBinding: { status: 'bogus' as 'present' } },
        { expectedChallenge, expectedOrigin: LOCALHOST_URL, expectedType: 'webauthn.get' },
      ),
    ).toThrow('Unexpected token_binding status of "bogus", expected one of "supported,present"');
  });

  test('errors carry a PasskeyError code', () => {
    try {
      checkClientData(clientData, {
        expectedChallenge: utf8Encode('other'),
        expectedOrigin: LOCALHOST_URL,
        expectedType: 'webauthn.get',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(PasskeyError);
    }
  });
});
