import { describe, expect, test } from 'bun:test';

import {
  aaguidToString,
  base64urlToBytes,
  bytesEqual,
  parseAuthenticatorData,
  parseBackupFlags,
} from '../index';
import { USER_VERIFICATION, USER_VERIFICATION_WITH_UV, YUBIKEY } from './fixtures';
import { sha256 } from './hash';

// Odoo 20 source: _vendor/webauthn/helpers/parse_authenticator_data.py and
// parse_backup_flags.py, aaguid_to_string.py.
const yubikeyAuthData = (YUBIKEY.auth.response.response as { authenticatorData: string })
  .authenticatorData;
const uvAuthData = (USER_VERIFICATION.auth.response.response as { authenticatorData: string })
  .authenticatorData;

describe('parseAuthenticatorData (parse_authenticator_data.py:10-106)', () => {
  test('splits rpIdHash, flags and the big-endian sign count', () => {
    const parsed = parseAuthenticatorData(base64urlToBytes(yubikeyAuthData));
    expect(bytesEqual(parsed.rpIdHash, sha256(new TextEncoder().encode('localhost')))).toBe(true);
    expect(parsed.flags).toEqual({
      up: true,
      uv: true,
      be: false,
      bs: false,
      at: false,
      ed: false,
    });
    expect(parsed.signCount).toBe(3);
    expect(parsed.headerLength).toBe(37);
  });

  test('the user-verification fixture has UP but not UV, and a count of 14', () => {
    const parsed = parseAuthenticatorData(base64urlToBytes(uvAuthData));
    expect(parsed.flags.up).toBe(true);
    expect(parsed.flags.uv).toBe(false);
    expect(parsed.signCount).toBe(14);
  });

  test('the UV-enabled replay has UV and a count of 21', () => {
    const parsed = parseAuthenticatorData(
      base64urlToBytes(USER_VERIFICATION_WITH_UV.authenticatorData),
    );
    expect(parsed.flags.uv).toBe(true);
    expect(parsed.signCount).toBe(21);
  });

  test('fewer than 37 bytes raises the Odoo message', () => {
    expect(() => parseAuthenticatorData(new Uint8Array(36))).toThrow(
      'Authenticator data was 36 bytes, expected at least 37 bytes',
    );
  });
});

describe('parseBackupFlags (parse_backup_flags.py:15-40)', () => {
  const flags = { up: true, uv: true, be: false, bs: false, at: false, ed: false };

  test('backup eligible means multi-device', () => {
    expect(parseBackupFlags({ ...flags, be: true, bs: true })).toEqual({
      credentialDeviceType: 'multi_device',
      credentialBackedUp: true,
    });
    expect(parseBackupFlags(flags)).toEqual({
      credentialDeviceType: 'single_device',
      credentialBackedUp: false,
    });
  });

  test('a backed-up single-device credential is impossible', () => {
    expect(() => parseBackupFlags({ ...flags, bs: true })).toThrow(
      'Single-device credential indicated that it was backed up, which should be impossible.',
    );
  });
});

describe('aaguidToString (aaguid_to_string.py:4-27)', () => {
  test('formats 16 bytes as a GUID', () => {
    expect(aaguidToString(new Uint8Array(16))).toBe('00000000-0000-0000-0000-000000000000');
    expect(
      aaguidToString(
        Uint8Array.from([
          0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0xfe, 0xdc, 0xba, 0x98, 0x76, 0x54, 0x32,
          0x10,
        ]),
      ),
    ).toBe('01234567-89ab-cdef-fedc-ba9876543210');
  });

  test('requires 16 bytes', () => {
    expect(() => aaguidToString(new Uint8Array(15))).toThrow(
      'AAGUID was 15 bytes, expected 16 bytes',
    );
  });
});
