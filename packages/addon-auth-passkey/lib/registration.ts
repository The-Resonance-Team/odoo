// Passkey creation values of Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/models/auth_passkey_key.py:115-128, 170-198
// - addons/auth_passkey/_vendor/webauthn/helpers/bytes_to_base64url.py:4-8
// - addons/auth_passkey/_vendor/webauthn/helpers/base64url_to_bytes.py:4-12
//
// The ORM writes (res.users.auth_passkey_key_ids, the public_key UPDATE and
// the session token refresh) are the caller's.

import { base64urlToBytes, bytesToBase64url, bytesToBase64urlPadded } from './encoding';
import { PasskeyError } from './errors';

/** assert message in make_key (auth_passkey_key.py:173). */
export const MISSING_REGISTRATION_MESSAGE = 'registration can not be empty';

/** The assert at the start of make_key (auth_passkey_key.py:173). */
export function assertRegistrationProvided(registration: unknown): asserts registration {
  if (!registration) {
    throw new PasskeyError('missing-registration', MISSING_REGISTRATION_MESSAGE);
  }
}

/** The credential id the registration verification returned. */
export interface RegistrationVerification {
  readonly credentialId: Uint8Array;
  readonly credentialPublicKey: Uint8Array;
}

/**
 * make_key's credential_identifier value (auth_passkey_key.py:181):
 * bytes_to_base64url, so URL-safe Base64 without padding.
 */
export function encodeCredentialIdentifier(credentialId: Uint8Array): string {
  return bytesToBase64url(credentialId);
}

/**
 * make_key's public_key column value (auth_passkey_key.py:184-188):
 * base64.urlsafe_b64encode(...).decode(), which keeps the '=' padding.
 */
export function encodeStoredPublicKey(credentialPublicKey: Uint8Array): string {
  return bytesToBase64urlPadded(credentialPublicKey);
}

/** base64url_to_bytes for the stored public_key (auth_passkey_key.py:93). */
export function decodeStoredPublicKey(publicKey: string): Uint8Array {
  return base64urlToBytes(publicKey);
}

export interface PasskeyCreationPlan {
  /** Values written through res.users.auth_passkey_key_ids (Command.create). */
  readonly values: {
    readonly name: string;
    readonly credentialIdentifier: string;
  };
  /** Value written to auth_passkey_key.public_key after the create. */
  readonly publicKey: string;
}

/**
 * The pure part of make_key (auth_passkey_key.py:170-198): the verification
 * result becomes the record values, with the two different Base64 encodings
 * Odoo stores.
 */
export function planPasskeyCreation(input: {
  readonly name: string;
  readonly verification: RegistrationVerification;
}): PasskeyCreationPlan {
  return {
    values: {
      name: input.name,
      credentialIdentifier: encodeCredentialIdentifier(input.verification.credentialId),
    },
    publicKey: encodeStoredPublicKey(input.verification.credentialPublicKey),
  };
}
