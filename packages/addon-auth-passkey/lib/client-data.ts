// CollectedClientData parsing and checks of Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/_vendor/webauthn/helpers/parse_client_data_json.py:11-65
// - addons/auth_passkey/_vendor/webauthn/authentication/verify_authentication_response.py:99-127
// - addons/auth_passkey/_vendor/webauthn/registration/verify_registration_response.py:121-149

import { base64urlToBytes, bytesEqual, utf8Decode } from './encoding';
import { PasskeyError } from './errors';

export type ClientDataType = 'webauthn.create' | 'webauthn.get';

export interface TokenBinding {
  readonly status: 'present' | 'supported';
  readonly id?: string;
}

export interface ParsedClientData {
  readonly type: string;
  readonly challenge: Uint8Array;
  readonly origin: string;
  readonly crossOrigin?: boolean;
  readonly tokenBinding?: TokenBinding;
}

/** The token binding statuses the vendored verify functions accept (verify_*_response.py:40-43, 61-64). */
export const EXPECTED_TOKEN_BINDING_STATUSES: readonly string[] = ['supported', 'present'];

/** Python truthiness for the JSON values bool() can receive. */
function pythonTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (typeof value === 'number') {
    return value !== 0 && !Number.isNaN(value);
  }
  if (typeof value === 'string') {
    return value.length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length > 0;
  }
  return true;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * parse_client_data_json (parse_client_data_json.py:11-65): decode the JSON
 * buffer, require type/challenge/origin, Base64URL-decode the challenge and
 * keep the optional crossOrigin and tokenBinding values.
 */
export function parseClientDataJson(value: Uint8Array | string): ParsedClientData {
  let text: string;
  if (typeof value === 'string') {
    text = value;
  } else {
    try {
      text = utf8Decode(value);
    } catch {
      throw new PasskeyError(
        'invalid-json-structure',
        'Unable to decode client_data_json bytes as JSON',
      );
    }
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new PasskeyError(
      'invalid-json-structure',
      'Unable to decode client_data_json bytes as JSON',
    );
  }
  if (!isPlainObject(json)) {
    throw new PasskeyError(
      'invalid-json-structure',
      'Unable to decode client_data_json bytes as JSON',
    );
  }
  for (const property of ['type', 'challenge', 'origin']) {
    if (!(property in json)) {
      throw new PasskeyError(
        'invalid-json-structure',
        `client_data_json missing required property "${property}"`,
      );
    }
  }
  if (typeof json.challenge !== 'string') {
    throw new PasskeyError(
      'invalid-json-structure',
      'client_data_json property "challenge" was not a string',
    );
  }
  if (typeof json.origin !== 'string') {
    throw new PasskeyError(
      'invalid-json-structure',
      'client_data_json property "origin" was not a string',
    );
  }

  const clientData: {
    type: string;
    challenge: Uint8Array;
    origin: string;
    crossOrigin?: boolean;
    tokenBinding?: TokenBinding;
  } = {
    type: String(json.type),
    challenge: base64urlToBytes(json.challenge),
    origin: json.origin,
  };

  if ('crossOrigin' in json) {
    clientData.crossOrigin = pythonTruthy(json.crossOrigin);
  }

  if ('tokenBinding' in json && isPlainObject(json.tokenBinding)) {
    const tokenBinding = json.tokenBinding;
    if (!('status' in tokenBinding)) {
      throw new PasskeyError(
        'invalid-json-structure',
        'token_binding missing required property "status"',
      );
    }
    const status = tokenBinding.status;
    // TokenBinding(status) only accepts the two enum values; any other value
    // (or a non-string) is ignored completely, as in parse_client_data_json.
    if (status === 'present' || status === 'supported') {
      clientData.tokenBinding = {
        status,
        ...('id' in tokenBinding ? { id: String(tokenBinding.id) } : {}),
      };
    }
  }

  return clientData;
}

export interface ClientDataExpectations {
  readonly expectedChallenge: Uint8Array;
  readonly expectedOrigin: string | readonly string[];
  readonly expectedType: ClientDataType;
}

function formatOrigins(origins: readonly string[]): string {
  return `[${origins.map((origin) => `'${origin}'`).join(', ')}]`;
}

/**
 * The client-data checks shared by verify_authentication_response
 * (verify_authentication_response.py:99-127) and verify_registration_response
 * (verify_registration_response.py:121-149).
 */
export function checkClientData(
  clientData: ParsedClientData,
  expectations: ClientDataExpectations,
): void {
  if (clientData.type !== expectations.expectedType) {
    throw new PasskeyError(
      'invalid-json-structure',
      `Unexpected client data type "${clientData.type}", expected "${expectations.expectedType}"`,
    );
  }
  if (!bytesEqual(clientData.challenge, expectations.expectedChallenge)) {
    throw new PasskeyError(
      'invalid-json-structure',
      'Client data challenge was not expected challenge',
    );
  }
  if (typeof expectations.expectedOrigin === 'string') {
    if (clientData.origin !== expectations.expectedOrigin) {
      throw new PasskeyError(
        'invalid-json-structure',
        `Unexpected client data origin "${clientData.origin}", expected "${expectations.expectedOrigin}"`,
      );
    }
  } else if (!expectations.expectedOrigin.includes(clientData.origin)) {
    throw new PasskeyError(
      'invalid-json-structure',
      `Unexpected client data origin "${clientData.origin}", expected one of ${formatOrigins(expectations.expectedOrigin)}`,
    );
  }
  if (
    clientData.tokenBinding &&
    !EXPECTED_TOKEN_BINDING_STATUSES.includes(clientData.tokenBinding.status)
  ) {
    throw new PasskeyError(
      'invalid-json-structure',
      `Unexpected token_binding status of "${clientData.tokenBinding.status}", expected one of "${EXPECTED_TOKEN_BINDING_STATUSES.join(',')}"`,
    );
  }
}
