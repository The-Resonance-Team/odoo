// Verification decisions of Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/_vendor/webauthn/authentication/verify_authentication_response.py:46-183
// - addons/auth_passkey/_vendor/webauthn/registration/verify_registration_response.py:67-288
//
// The cryptographic primitives are caller-supplied: hashing (sha256), signature
// verification, COSE public-key decoding and CBOR attestation parsing. This
// module keeps every non-cryptographic decision Odoo makes around them.

import {
  aaguidToString,
  parseBackupFlags,
  type CredentialDeviceType,
  type ParsedAttestation,
} from './attestation';
import { parseAuthenticatorData, type ParsedAuthenticatorData } from './authenticator-data';
import { checkClientData, parseClientDataJson, type ParsedClientData } from './client-data';
import {
  parseAuthenticationCredentialJson,
  parseRegistrationCredentialJson,
  type ParsedAuthenticationCredential,
  type ParsedRegistrationCredential,
} from './credential';
import { bytesEqual, bytesToBase64url, utf8Encode } from './encoding';
import { PasskeyError } from './errors';
import { DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS } from './options';

export interface HashHook {
  /** SHA-256, used for the RP ID hash and the client-data hash. */
  sha256(data: Uint8Array): Uint8Array;
}

export interface CryptoHooks extends HashHook {
  /** Verify the assertion signature over the signed data with the stored public key. */
  verifySignature(input: { signature: Uint8Array; data: Uint8Array }): boolean;
}

function concat(left: Uint8Array, right: Uint8Array): Uint8Array {
  const output = new Uint8Array(left.length + right.length);
  output.set(left, 0);
  output.set(right, left.length);
  return output;
}

/** The id/rawId and type checks shared by both ceremonies (verify_*_response.py:84-91, 107-114). */
export function checkCredentialShape(
  credential: { readonly id: string; readonly rawId: Uint8Array; readonly type: string },
  ceremony: 'authentication' | 'registration',
): void {
  const code =
    ceremony === 'authentication'
      ? 'invalid-authentication-response'
      : 'invalid-registration-response';
  if (bytesToBase64url(credential.rawId) !== credential.id) {
    throw new PasskeyError(code, 'id and raw_id were not equivalent');
  }
  if (credential.type !== 'public-key') {
    throw new PasskeyError(
      code,
      `Unexpected credential type "${credential.type}", expected "public-key"`,
    );
  }
}

/**
 * The sign-count replay guard (verify_authentication_response.py:146-155).
 * When either count is positive the new count must be strictly greater.
 */
export function checkSignCount(authSignCount: number, currentSignCount: number): void {
  if ((authSignCount > 0 || currentSignCount > 0) && authSignCount <= currentSignCount) {
    throw new PasskeyError(
      'invalid-authentication-response',
      `Response sign count of ${authSignCount} was not greater than current count of ${currentSignCount}`,
    );
  }
}

export interface VerifyAuthenticationInput extends CryptoHooks {
  readonly credential: string | Record<string, unknown>;
  readonly expectedChallenge: Uint8Array;
  readonly expectedOrigin: string | readonly string[];
  readonly expectedRpId: string;
  readonly currentSignCount: number;
  readonly requireUserVerification?: boolean;
}

export interface VerifiedAuthentication {
  readonly credentialId: Uint8Array;
  readonly newSignCount: number;
  readonly credentialDeviceType: CredentialDeviceType;
  readonly credentialBackedUp: boolean;
  readonly clientData: ParsedClientData;
  readonly authenticatorData: ParsedAuthenticatorData;
}

/**
 * verify_authentication_response (verify_authentication_response.py:46-183):
 * credential shape, client data, RP ID hash, user presence/verification and
 * sign count, then the signature decision. Returns the new sign count the
 * model stores.
 */
export function verifyAuthenticationResponse(
  input: VerifyAuthenticationInput,
): VerifiedAuthentication {
  const credential: ParsedAuthenticationCredential = parseAuthenticationCredentialJson(
    input.credential,
  );
  checkCredentialShape(credential, 'authentication');

  const clientData = parseClientDataJson(credential.response.clientDataJSON);
  checkClientData(clientData, {
    expectedChallenge: input.expectedChallenge,
    expectedOrigin: input.expectedOrigin,
    expectedType: 'webauthn.get',
  });

  const authenticatorData = parseAuthenticatorData(credential.response.authenticatorData);

  const expectedRpIdHash = input.sha256(utf8Encode(input.expectedRpId));
  if (!bytesEqual(authenticatorData.rpIdHash, expectedRpIdHash)) {
    throw new PasskeyError('invalid-authentication-response', 'Unexpected RP ID hash');
  }
  if (!authenticatorData.flags.up) {
    throw new PasskeyError(
      'invalid-authentication-response',
      'User was not present during authentication',
    );
  }
  if (input.requireUserVerification && !authenticatorData.flags.uv) {
    throw new PasskeyError(
      'invalid-authentication-response',
      'User verification is required but user was not verified during authentication',
    );
  }
  checkSignCount(authenticatorData.signCount, input.currentSignCount);

  const clientDataHash = input.sha256(credential.response.clientDataJSON);
  const signedData = concat(credential.response.authenticatorData, clientDataHash);
  if (!input.verifySignature({ signature: credential.response.signature, data: signedData })) {
    throw new PasskeyError(
      'invalid-authentication-response',
      'Could not verify authentication signature',
    );
  }

  const backupFlags = parseBackupFlags(authenticatorData.flags);
  return {
    credentialId: credential.rawId,
    newSignCount: authenticatorData.signCount,
    credentialDeviceType: backupFlags.credentialDeviceType,
    credentialBackedUp: backupFlags.credentialBackedUp,
    clientData,
    authenticatorData,
  };
}

export interface VerifyRegistrationInput extends HashHook {
  readonly credential: string | Record<string, unknown>;
  readonly expectedChallenge: Uint8Array;
  readonly expectedOrigin: string | readonly string[];
  readonly expectedRpId: string;
  readonly requireUserVerification?: boolean;
  readonly supportedPublicKeyAlgorithms?: readonly number[];
  /** CBOR attestation object parser (parse_attestation_object), caller-supplied. */
  readonly parseAttestationObject: (attestationObject: Uint8Array) => ParsedAttestation;
  /** Attestation statement verifier for formats other than none; caller-supplied. */
  readonly verifyAttestation?: (attestation: ParsedAttestation) => boolean;
}

export interface VerifiedRegistration {
  readonly credentialId: Uint8Array;
  readonly credentialPublicKey: Uint8Array;
  readonly signCount: number;
  readonly aaguid: string;
  readonly fmt: string;
  readonly credentialType: 'public-key';
  readonly userVerified: boolean;
  readonly credentialDeviceType: CredentialDeviceType;
  readonly credentialBackedUp: boolean;
}

/**
 * verify_registration_response (verify_registration_response.py:67-288):
 * credential shape, client data, authenticator flags, attested credential
 * presence and algorithm support, then the attestation-format decision. The
 * CBOR parse and the attestation signature are caller-supplied.
 */
export function verifyRegistrationResponse(input: VerifyRegistrationInput): VerifiedRegistration {
  const credential: ParsedRegistrationCredential = parseRegistrationCredentialJson(
    input.credential,
  );
  checkCredentialShape(credential, 'registration');

  const clientData = parseClientDataJson(credential.response.clientDataJSON);
  checkClientData(clientData, {
    expectedChallenge: input.expectedChallenge,
    expectedOrigin: input.expectedOrigin,
    expectedType: 'webauthn.create',
  });

  const attestation = input.parseAttestationObject(credential.response.attestationObject);
  const authData = parseAuthenticatorData(attestation.authData);

  const expectedRpIdHash = input.sha256(utf8Encode(input.expectedRpId));
  if (!bytesEqual(authData.rpIdHash, expectedRpIdHash)) {
    throw new PasskeyError('invalid-registration-response', 'Unexpected RP ID hash');
  }
  if (!authData.flags.up) {
    throw new PasskeyError(
      'invalid-registration-response',
      'User was not present during attestation',
    );
  }
  if (input.requireUserVerification && !authData.flags.uv) {
    throw new PasskeyError(
      'invalid-registration-response',
      'User verification is required but user was not verified during attestation',
    );
  }

  const attested = attestation.attestedCredentialData;
  if (!attested) {
    throw new PasskeyError(
      'invalid-registration-response',
      'Authenticator did not provide attested credential data',
    );
  }
  if (!attested.credentialId) {
    throw new PasskeyError(
      'invalid-registration-response',
      'Authenticator did not provide a credential ID',
    );
  }
  if (!attested.credentialPublicKey) {
    throw new PasskeyError(
      'invalid-registration-response',
      'Authenticator did not provide a credential public key',
    );
  }
  if (!attested.aaguid) {
    throw new PasskeyError(
      'invalid-registration-response',
      'Authenticator did not provide an AAGUID',
    );
  }

  const supported = input.supportedPublicKeyAlgorithms ?? DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS;
  const algorithm = attested.publicKeyAlgorithm;
  if (algorithm !== undefined && algorithm !== null && !supported.includes(algorithm)) {
    throw new PasskeyError(
      'invalid-registration-response',
      `Unsupported credential public key alg "${algorithm}", expected one of: [${supported.join(', ')}]`,
    );
  }

  let verified = false;
  if (attestation.fmt === 'none') {
    const statement = attestation.attestationStatement ?? {};
    const anyFieldSet = Object.values(statement).some(
      (field) => field !== null && field !== undefined,
    );
    if (anyFieldSet) {
      throw new PasskeyError(
        'invalid-registration-response',
        'None attestation had unexpected attestation statement',
      );
    }
    verified = true;
  } else if (input.verifyAttestation) {
    verified = input.verifyAttestation(attestation);
  } else {
    throw new PasskeyError(
      'invalid-registration-response',
      `Unsupported attestation type "${attestation.fmt}"`,
    );
  }
  if (!verified) {
    throw new PasskeyError(
      'invalid-registration-response',
      'Attestation statement could not be verified',
    );
  }

  const backupFlags = parseBackupFlags(authData.flags);
  return {
    credentialId: attested.credentialId,
    credentialPublicKey: attested.credentialPublicKey,
    signCount: authData.signCount,
    aaguid: aaguidToString(attested.aaguid),
    fmt: attestation.fmt,
    credentialType: 'public-key',
    userVerified: authData.flags.uv,
    credentialDeviceType: backupFlags.credentialDeviceType,
    credentialBackedUp: backupFlags.credentialBackedUp,
  };
}
