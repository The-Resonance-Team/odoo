// Attestation helpers of Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/_vendor/webauthn/helpers/parse_backup_flags.py:1-34
// - addons/auth_passkey/_vendor/webauthn/helpers/aaguid_to_string.py:1-27
// - addons/auth_passkey/_vendor/webauthn/helpers/structs.py (CredentialDeviceType)

import type { AuthenticatorDataFlags } from './authenticator-data';
import { PasskeyError } from './errors';

export type CredentialDeviceType = 'single_device' | 'multi_device';

export interface ParsedBackupFlags {
  readonly credentialDeviceType: CredentialDeviceType;
  readonly credentialBackedUp: boolean;
}

/**
 * parse_backup_flags (parse_backup_flags.py:14-34): backup eligible means a
 * multi-device credential; backup state on a single-device credential is
 * impossible and raises.
 */
export function parseBackupFlags(flags: AuthenticatorDataFlags): ParsedBackupFlags {
  const credentialDeviceType: CredentialDeviceType = flags.be ? 'multi_device' : 'single_device';
  if (credentialDeviceType === 'single_device' && flags.bs) {
    throw new PasskeyError(
      'invalid-backup-flags',
      'Single-device credential indicated that it was backed up, which should be impossible.',
    );
  }
  return { credentialDeviceType, credentialBackedUp: flags.bs };
}

/** aaguid_to_string (aaguid_to_string.py:4-27): 16 bytes as a GUID string. */
export function aaguidToString(value: Uint8Array): string {
  if (value.length !== 16) {
    throw new RangeError(`AAGUID was ${value.length} bytes, expected 16 bytes`);
  }
  const hex = [...value].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

/**
 * The attested credential data the caller's CBOR parser extracts from the
 * authenticator data (parse_authenticator_data.py:57-92).
 */
export interface AttestedCredentialData {
  readonly aaguid?: Uint8Array | null;
  readonly credentialId?: Uint8Array | null;
  readonly credentialPublicKey?: Uint8Array | null;
  /** COSE algorithm id decoded from the public key (decode_credential_public_key). */
  readonly publicKeyAlgorithm?: number | null;
}

/**
 * The parts of a parsed attestation object the registration decisions need.
 * CBOR parsing itself (parse_attestation_object) is the caller's.
 */
export interface ParsedAttestation {
  readonly fmt: string;
  readonly authData: Uint8Array;
  readonly attestedCredentialData?: AttestedCredentialData | null;
  /** Every attestation-statement field; absent fields are null/undefined. */
  readonly attestationStatement?: Readonly<Record<string, unknown>> | null;
}
