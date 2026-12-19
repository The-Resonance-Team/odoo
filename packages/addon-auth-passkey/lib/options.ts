// WebAuthn option builders of Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/_vendor/webauthn/authentication/generate_authentication_options.py
// - addons/auth_passkey/_vendor/webauthn/registration/generate_registration_options.py
// - addons/auth_passkey/_vendor/webauthn/helpers/options_to_json.py
// - addons/auth_passkey/models/auth_passkey_key.py:75-113
//
// Challenge randomness (secrets.token_bytes(64)) is caller-supplied: both
// builders require the challenge bytes.

import { bytesToBase64url } from './encoding';

/** Default hint in milliseconds (generate_*_options.py: timeout=60000). */
export const DEFAULT_TIMEOUT_MS = 60_000;

/** COSE algorithm ids accepted by registration by default (generate_registration_options.py:52-62). */
export const DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS: readonly number[] = [
  -7, -8, -36, -37, -38, -39, -257, -258, -259,
];

/** COSE ids Odoo names in the same order, for messages and the ledger. */
export const COSE_ALGORITHM_NAMES: Readonly<Record<number, string>> = {
  '-7': 'ECDSA_SHA_256',
  '-8': 'EDDSA',
  '-36': 'ECDSA_SHA_512',
  '-37': 'RSASSA_PSS_SHA_256',
  '-38': 'RSASSA_PSS_SHA_384',
  '-39': 'RSASSA_PSS_SHA_512',
  '-257': 'RSASSA_PKCS1_v1_5_SHA_256',
  '-258': 'RSASSA_PKCS1_v1_5_SHA_384',
  '-259': 'RSASSA_PKCS1_v1_5_SHA_512',
  '-65535': 'RSASSA_PKCS1_v1_5_SHA_1',
};

export type UserVerificationRequirement = 'required' | 'preferred' | 'discouraged';
export type ResidentKeyRequirement = 'discouraged' | 'preferred' | 'required';
export type AuthenticatorAttachment = 'platform' | 'cross-platform';
export type AttestationConveyancePreference = 'none' | 'indirect' | 'direct' | 'enterprise';

export interface CredentialDescriptorInput {
  readonly id: Uint8Array;
  readonly type?: 'public-key';
  readonly transports?: readonly string[];
}

interface CredentialDescriptorJson {
  readonly id: string;
  readonly type: string;
  readonly transports?: readonly string[];
}

export interface AuthenticationOptionsInput {
  readonly rpId: string;
  readonly challenge: Uint8Array;
  readonly timeout?: number;
  readonly allowCredentials?: readonly CredentialDescriptorInput[];
  readonly userVerification?: UserVerificationRequirement;
}

export interface AuthenticationOptionsJson {
  readonly challenge: string;
  readonly timeout: number;
  readonly rpId: string;
  readonly allowCredentials: readonly CredentialDescriptorJson[];
  readonly userVerification: UserVerificationRequirement;
}

function descriptorToJson(descriptor: CredentialDescriptorInput): CredentialDescriptorJson {
  const json: { id: string; type: string; transports?: readonly string[] } = {
    id: bytesToBase64url(descriptor.id),
    type: descriptor.type ?? 'public-key',
  };
  if (descriptor.transports && descriptor.transports.length > 0) {
    json.transports = [...descriptor.transports];
  }
  return json;
}

/**
 * generate_authentication_options + options_to_json
 * (generate_authentication_options.py:13-53; options_to_json.py:103-135).
 * Odoo calls it with the base URL host and user verification required
 * (auth_passkey_key.py:78-81).
 */
export function buildAuthenticationOptions(
  input: AuthenticationOptionsInput,
): AuthenticationOptionsJson {
  if (!input.rpId) {
    throw new Error('rp_id cannot be an empty string');
  }
  return {
    challenge: bytesToBase64url(input.challenge),
    timeout: input.timeout ?? DEFAULT_TIMEOUT_MS,
    rpId: input.rpId,
    allowCredentials: (input.allowCredentials ?? []).map(descriptorToJson),
    userVerification: input.userVerification ?? 'preferred',
  };
}

export interface AuthenticatorSelectionCriteriaInput {
  readonly authenticatorAttachment?: AuthenticatorAttachment;
  readonly residentKey?: ResidentKeyRequirement;
  readonly requireResidentKey?: boolean;
  readonly userVerification?: UserVerificationRequirement;
}

interface AuthenticatorSelectionCriteriaJson {
  readonly authenticatorAttachment?: AuthenticatorAttachment;
  readonly residentKey?: ResidentKeyRequirement;
  readonly requireResidentKey: boolean;
  readonly userVerification?: UserVerificationRequirement;
}

export interface RegistrationOptionsInput {
  readonly rpId: string;
  readonly rpName: string;
  readonly userName: string;
  readonly userId: Uint8Array;
  readonly userDisplayName?: string;
  readonly challenge: Uint8Array;
  readonly timeout?: number;
  readonly attestation?: AttestationConveyancePreference;
  readonly authenticatorSelection?: AuthenticatorSelectionCriteriaInput;
  readonly excludeCredentials?: readonly CredentialDescriptorInput[];
  readonly supportedPublicKeyAlgorithms?: readonly number[];
}

export interface RegistrationOptionsJson {
  readonly rp: { readonly name: string; readonly id: string };
  readonly user: { readonly id: string; readonly name: string; readonly displayName: string };
  readonly challenge: string;
  readonly pubKeyCredParams: readonly { readonly type: 'public-key'; readonly alg: number }[];
  readonly timeout: number;
  readonly excludeCredentials: readonly CredentialDescriptorJson[];
  readonly authenticatorSelection?: AuthenticatorSelectionCriteriaJson;
  readonly attestation: AttestationConveyancePreference;
}

function selectionToJson(
  selection: AuthenticatorSelectionCriteriaInput,
): AuthenticatorSelectionCriteriaJson {
  const json: {
    authenticatorAttachment?: AuthenticatorAttachment;
    residentKey?: ResidentKeyRequirement;
    requireResidentKey: boolean;
    userVerification?: UserVerificationRequirement;
  } = {
    // generate_registration_options.py:236-239: a required resident key
    // implies requireResidentKey.
    requireResidentKey:
      selection.residentKey === 'required' ? true : (selection.requireResidentKey ?? false),
  };
  if (selection.authenticatorAttachment !== undefined) {
    json.authenticatorAttachment = selection.authenticatorAttachment;
  }
  if (selection.residentKey !== undefined) {
    json.residentKey = selection.residentKey;
  }
  if (selection.userVerification !== undefined) {
    json.userVerification = selection.userVerification;
  }
  return json;
}

/**
 * generate_registration_options + options_to_json
 * (generate_registration_options.py:66-190; options_to_json.py:21-101).
 * Odoo calls it with rp_name 'Odoo', user_id str(user.id).encode(),
 * user_name login, resident key required and user verification required
 * (auth_passkey_key.py:100-113).
 */
export function buildRegistrationOptions(input: RegistrationOptionsInput): RegistrationOptionsJson {
  if (!input.rpId) {
    throw new Error('rp_id cannot be an empty string');
  }
  if (!input.rpName) {
    throw new Error('rp_name cannot be an empty string');
  }
  if (!input.userName) {
    throw new Error('user_name cannot be an empty string');
  }
  const algorithms = input.supportedPublicKeyAlgorithms ?? DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS;
  const json: {
    rp: { name: string; id: string };
    user: { id: string; name: string; displayName: string };
    challenge: string;
    pubKeyCredParams: { type: 'public-key'; alg: number }[];
    timeout: number;
    excludeCredentials: CredentialDescriptorJson[];
    authenticatorSelection?: AuthenticatorSelectionCriteriaJson;
    attestation: AttestationConveyancePreference;
  } = {
    rp: { name: input.rpName, id: input.rpId },
    user: {
      id: bytesToBase64url(input.userId),
      name: input.userName,
      displayName: input.userDisplayName ?? input.userName,
    },
    challenge: bytesToBase64url(input.challenge),
    pubKeyCredParams: algorithms.map((alg) => ({ type: 'public-key', alg })),
    timeout: input.timeout ?? DEFAULT_TIMEOUT_MS,
    excludeCredentials: (input.excludeCredentials ?? []).map(descriptorToJson),
    attestation: input.attestation ?? 'none',
  };
  if (input.authenticatorSelection !== undefined) {
    json.authenticatorSelection = selectionToJson(input.authenticatorSelection);
  }
  return json;
}
