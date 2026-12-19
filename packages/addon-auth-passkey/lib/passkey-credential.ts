// The webauthn credential branches of res.users in Odoo 20 auth_passkey.
//
// Source: addons/auth_passkey/models/res_users.py:37-76 (pinned 67611077d3ee).
//
// The credential dict is Odoo's login/credential payload; the database lookup
// and the cryptographic verification are caller-supplied callbacks. Both
// errors below are AccessDenied in Odoo.

import { PasskeyError } from './errors';

/** The credential type auth_passkey adds (res_users.py:38, 53). */
export const CREDENTIAL_TYPE_WEBAUTHN = 'webauthn';

/** AccessDenied message for an unknown passkey (res_users.py:48, 60). */
export const UNKNOWN_PASSKEY_MESSAGE = 'Unknown passkey';

/** Odoo's credential payload, as a plain object. */
export type PasskeyCredential = Record<string, unknown>;

/**
 * The json.loads(credential['webauthn_response']) shared by _login
 * (res_users.py:39) and _check_credentials (res_users.py:54). Returns null when
 * the credential is not a webauthn one, so the caller can delegate to super().
 */
export function parseWebauthnCredentialResponse(
  credential: PasskeyCredential,
): Record<string, unknown> | null {
  if (credential.type !== CREDENTIAL_TYPE_WEBAUTHN) {
    return null;
  }
  const raw = credential.webauthn_response;
  if (typeof raw !== 'string') {
    throw new PasskeyError('invalid-json-structure', 'Unable to decode credential as JSON');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new PasskeyError('invalid-json-structure', 'Unable to decode credential as JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new PasskeyError('invalid-json-structure', 'Credential was not a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function credentialId(webauthn: Record<string, unknown>): string {
  const id = webauthn.id;
  if (typeof id !== 'string') {
    // Odoo would raise KeyError; the port names the missing field.
    throw new PasskeyError('invalid-json-structure', 'Credential missing required id');
  }
  return id;
}

/**
 * _login (res_users.py:37-50): for a webauthn credential, resolve the user
 * login from the credential identifier and put it on the credential. Returns
 * null for other credential types so the caller runs super()._login.
 */
export function resolvePasskeyLogin(
  credential: PasskeyCredential,
  findLoginByCredentialId: (credentialIdentifier: string) => string | null | undefined,
): (PasskeyCredential & { login: string }) | null {
  const webauthn = parseWebauthnCredentialResponse(credential);
  if (!webauthn) {
    return null;
  }
  const login = findLoginByCredentialId(credentialId(webauthn));
  if (login === null || login === undefined) {
    throw new PasskeyError('unknown-passkey', UNKNOWN_PASSKEY_MESSAGE);
  }
  return { ...credential, login };
}

/** A stored passkey, as far as the credential check needs it. */
export interface StoredPasskey {
  readonly publicKey: string;
  readonly signCount: number;
}

/** The credential dict Odoo returns after a successful passkey check (res_users.py:70-74). */
export interface PasskeyAuthResult {
  readonly kind: 'passkey';
  readonly uid: number;
  readonly authMethod: 'passkey';
  readonly mfa: 'skip';
  readonly newSignCount: number;
}

export interface CheckPasskeyCredentialsInput {
  readonly credential: PasskeyCredential;
  /** self.env.user.id. */
  readonly uid: number;
  /** The sudo search on create_uid + credential_identifier (res_users.py:55-58). */
  readonly findPasskey: (
    uid: number,
    credentialIdentifier: string,
  ) => StoredPasskey | null | undefined;
  /** _verify_auth: returns the new sign count or throws an invalid-authentication-response. */
  readonly verify: (input: {
    readonly auth: Record<string, unknown>;
    readonly publicKey: string;
    readonly signCount: number;
  }) => number;
}

/**
 * _check_credentials webauthn branch (res_users.py:52-76): look the passkey up
 * for the user, verify the assertion, and return the auth result. The
 * sign_count write is the caller's (the returned value). An unknown passkey or
 * a failed verification is AccessDenied in Odoo; the caller maps the thrown
 * PasskeyError codes.
 */
export function checkPasskeyCredentials(
  input: CheckPasskeyCredentialsInput,
): { readonly kind: 'delegate' } | PasskeyAuthResult {
  const webauthn = parseWebauthnCredentialResponse(input.credential);
  if (!webauthn) {
    return { kind: 'delegate' };
  }
  const passkey = input.findPasskey(input.uid, credentialId(webauthn));
  if (!passkey) {
    throw new PasskeyError('unknown-passkey', UNKNOWN_PASSKEY_MESSAGE);
  }
  const newSignCount = input.verify({
    auth: webauthn,
    publicKey: passkey.publicKey,
    signCount: passkey.signCount,
  });
  return {
    kind: 'passkey',
    uid: input.uid,
    authMethod: 'passkey',
    mfa: 'skip',
    newSignCount,
  };
}
