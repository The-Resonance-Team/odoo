// Authenticator data parsing of Odoo 20 auth_passkey.
//
// Source: addons/auth_passkey/_vendor/webauthn/helpers/parse_authenticator_data.py:10-106
// (pinned 67611077d3ee). Only the fixed 37-byte header is parsed: the
// attested credential data and the extensions are CBOR, which the ledger
// leaves to the caller.

import { PasskeyError } from './errors';

/** The flags byte bits (parse_authenticator_data.py:34-51; structs.py AuthenticatorDataFlags). */
export interface AuthenticatorDataFlags {
  /** User Present, bit 0. */
  readonly up: boolean;
  /** User Verified, bit 2. */
  readonly uv: boolean;
  /** Backup Eligible, bit 3. */
  readonly be: boolean;
  /** Backup State, bit 4. */
  readonly bs: boolean;
  /** Attested credential data included, bit 6. */
  readonly at: boolean;
  /** Extension data included, bit 7. */
  readonly ed: boolean;
}

export interface ParsedAuthenticatorData {
  readonly rpIdHash: Uint8Array;
  readonly flags: AuthenticatorDataFlags;
  readonly signCount: number;
  /** Number of bytes the header consumed; the rest is CBOR for the caller. */
  readonly headerLength: number;
}

function readUint32BigEndian(value: Uint8Array, offset: number): number {
  return (
    (((value[offset] as number) << 24) |
      ((value[offset + 1] as number) << 16) |
      ((value[offset + 2] as number) << 8) |
      (value[offset + 3] as number)) >>>
    0
  );
}

/**
 * parse_authenticator_data (parse_authenticator_data.py:10-106): require at
 * least 37 bytes, then split rpIdHash (32), flags (1) and signCount (4,
 * big-endian).
 */
export function parseAuthenticatorData(value: Uint8Array): ParsedAuthenticatorData {
  if (value.length < 37) {
    throw new PasskeyError(
      'invalid-authenticator-data-structure',
      `Authenticator data was ${value.length} bytes, expected at least 37 bytes`,
    );
  }
  const flagsByte = value[32] as number;
  return {
    rpIdHash: value.slice(0, 32),
    flags: {
      up: (flagsByte & (1 << 0)) !== 0,
      uv: (flagsByte & (1 << 2)) !== 0,
      be: (flagsByte & (1 << 3)) !== 0,
      bs: (flagsByte & (1 << 4)) !== 0,
      at: (flagsByte & (1 << 6)) !== 0,
      ed: (flagsByte & (1 << 7)) !== 0,
    },
    signCount: readUint32BigEndian(value, 33),
    headerLength: 37,
  };
}
