// WebAuthn credential JSON parsing of Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/_vendor/webauthn/helpers/parse_authentication_credential_json.py:15-100
// - addons/auth_passkey/_vendor/webauthn/helpers/parse_registration_credential_json.py:16-97
//
// The transport/attachment enums are kept as their string values. Unknown
// transports are dropped, as the Python enum loop does.

import { base64urlToBytes } from './encoding';
import { PasskeyError } from './errors';

export const AUTHENTICATOR_ATTACHMENTS = ['platform', 'cross-platform'] as const;
export type AuthenticatorAttachment = (typeof AUTHENTICATOR_ATTACHMENTS)[number];

export const AUTHENTICATOR_TRANSPORTS = [
  'usb',
  'nfc',
  'ble',
  'internal',
  'cable',
  'hybrid',
] as const;

export interface ParsedAuthenticationResponse {
  readonly clientDataJSON: Uint8Array;
  readonly authenticatorData: Uint8Array;
  readonly signature: Uint8Array;
  readonly userHandle: Uint8Array | null;
}

export interface ParsedAuthenticationCredential {
  readonly id: string;
  readonly rawId: Uint8Array;
  readonly response: ParsedAuthenticationResponse;
  readonly authenticatorAttachment: AuthenticatorAttachment | null;
  readonly type: 'public-key';
}

export interface ParsedRegistrationResponse {
  readonly clientDataJSON: Uint8Array;
  readonly attestationObject: Uint8Array;
  readonly transports: readonly string[] | null;
}

export interface ParsedRegistrationCredential {
  readonly id: string;
  readonly rawId: Uint8Array;
  readonly response: ParsedRegistrationResponse;
  readonly authenticatorAttachment: AuthenticatorAttachment | null;
  readonly type: 'public-key';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJsonInput(value: string | Record<string, unknown>): Record<string, unknown> {
  if (typeof value === 'string') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new PasskeyError('invalid-json-structure', 'Unable to decode credential as JSON');
    }
    if (!isPlainObject(parsed)) {
      throw new PasskeyError('invalid-json-structure', 'Credential was not a JSON object');
    }
    return parsed;
  }
  if (!isPlainObject(value)) {
    throw new PasskeyError('invalid-json-structure', 'Credential was not a JSON object');
  }
  return value;
}

function requireString(record: Record<string, unknown>, key: string, message: string): string {
  const value = record[key];
  if (typeof value !== 'string') {
    throw new PasskeyError('invalid-json-structure', message);
  }
  return value;
}

function parseAttachment(value: unknown): AuthenticatorAttachment | null {
  if (typeof value !== 'string') {
    return null;
  }
  if (!(AUTHENTICATOR_ATTACHMENTS as readonly string[]).includes(value)) {
    throw new PasskeyError(
      'invalid-json-structure',
      'Credential had unexpected authenticatorAttachment',
    );
  }
  return value as AuthenticatorAttachment;
}

function parseCredentialType(value: unknown): 'public-key' {
  if (value !== 'public-key') {
    throw new PasskeyError('invalid-json-structure', 'Credential had unexpected type');
  }
  return 'public-key';
}

/**
 * parse_authentication_credential_json
 * (parse_authentication_credential_json.py:15-100). The user handle, when a
 * string, is Base64URL-decoded; a non-string non-null handle is rejected.
 */
export function parseAuthenticationCredentialJson(
  value: string | Record<string, unknown>,
): ParsedAuthenticationCredential {
  const json = parseJsonInput(value);
  const id = requireString(json, 'id', 'Credential missing required id');
  const rawId = requireString(json, 'rawId', 'Credential missing required rawId');
  if (!isPlainObject(json.response)) {
    throw new PasskeyError('invalid-json-structure', 'Credential missing required response');
  }
  const response = json.response;
  const clientDataJSON = requireString(
    response,
    'clientDataJSON',
    'Credential response missing required clientDataJSON',
  );
  const authenticatorData = requireString(
    response,
    'authenticatorData',
    'Credential response missing required authenticatorData',
  );
  const signature = requireString(
    response,
    'signature',
    'Credential response missing required signature',
  );
  const type = parseCredentialType(json.type);

  let userHandle: Uint8Array | null = null;
  const rawUserHandle = response.userHandle;
  if (typeof rawUserHandle === 'string') {
    userHandle = base64urlToBytes(rawUserHandle);
  } else if (rawUserHandle !== null && rawUserHandle !== undefined) {
    throw new PasskeyError(
      'invalid-json-structure',
      'Credential response had unexpected userHandle',
    );
  }

  const authenticatorAttachment = parseAttachment(json.authenticatorAttachment);
  try {
    return {
      id,
      rawId: base64urlToBytes(rawId),
      response: {
        clientDataJSON: base64urlToBytes(clientDataJSON),
        authenticatorData: base64urlToBytes(authenticatorData),
        signature: base64urlToBytes(signature),
        userHandle,
      },
      authenticatorAttachment,
      type,
    };
  } catch (error) {
    if (error instanceof PasskeyError) {
      throw error;
    }
    throw new PasskeyError(
      'invalid-authentication-response',
      'Could not parse authentication credential from JSON data',
    );
  }
}

/**
 * parse_registration_credential_json
 * (parse_registration_credential_json.py:16-97). Unknown transport strings
 * are dropped; a non-list transports value becomes null.
 */
export function parseRegistrationCredentialJson(
  value: string | Record<string, unknown>,
): ParsedRegistrationCredential {
  const json = parseJsonInput(value);
  const id = requireString(json, 'id', 'Credential missing required id');
  const rawId = requireString(json, 'rawId', 'Credential missing required rawId');
  if (!isPlainObject(json.response)) {
    throw new PasskeyError('invalid-json-structure', 'Credential missing required response');
  }
  const response = json.response;
  const clientDataJSON = requireString(
    response,
    'clientDataJSON',
    'Credential response missing required clientDataJSON',
  );
  const attestationObject = requireString(
    response,
    'attestationObject',
    'Credential response missing required attestationObject',
  );
  const type = parseCredentialType(json.type);

  let transports: string[] | null = null;
  if (Array.isArray(response.transports)) {
    transports = response.transports.filter(
      (transport): transport is string =>
        typeof transport === 'string' &&
        (AUTHENTICATOR_TRANSPORTS as readonly string[]).includes(transport),
    );
  }

  const authenticatorAttachment = parseAttachment(json.authenticatorAttachment);
  try {
    return {
      id,
      rawId: base64urlToBytes(rawId),
      response: {
        clientDataJSON: base64urlToBytes(clientDataJSON),
        attestationObject: base64urlToBytes(attestationObject),
        transports,
      },
      authenticatorAttachment,
      type,
    };
  } catch (error) {
    if (error instanceof PasskeyError) {
      throw error;
    }
    throw new PasskeyError(
      'invalid-registration-response',
      'Could not parse registration credential from JSON data',
    );
  }
}
