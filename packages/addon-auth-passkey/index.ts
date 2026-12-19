// Public entry point: pure ports of Odoo 20 auth_passkey behavior, the
// passkey login addon (models/auth_passkey_key.py, models/res_users.py,
// models/res_users_identitycheck.py, mobile_utils.py and the vendored
// webauthn helpers). Implementation lives in lib/ and is private
// (packages/README.md). The crypto primitives (hashing, signature checks,
// COSE/CBOR parsing), the ORM writes, the HTTP session, the controllers and the
// views are not ported; docs/diff/auth-passkey.md maps every method to ported,
// gap or out of scope.

export { PasskeyError } from './lib/errors';
export type { PasskeyErrorCode } from './lib/errors';

export {
  base64urlToBytes,
  bytesEqual,
  bytesToBase64url,
  bytesToBase64urlPadded,
  hexToBytes,
  utf8Decode,
  utf8Encode,
} from './lib/encoding';

export {
  APP_SHA256_CERT_FINGERPRINTS,
  VALID_APK_KEY_HASHES,
  WEB_WELL_KNOWN_ANDROID,
  apkKeyHash,
} from './lib/android';
export type { AndroidAssetLink, AppCertificateFingerprints } from './lib/android';

export { allowedOrigins, hostFromBaseUrl, originFromBaseUrl } from './lib/origins';

export {
  MISSING_CHALLENGE_MESSAGE,
  WEBAUTHN_CHALLENGE_KEY,
  storeChallenge,
  takeChallenge,
} from './lib/challenge';
export type { ChallengeSession } from './lib/challenge';

export {
  COSE_ALGORITHM_NAMES,
  DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS,
  DEFAULT_TIMEOUT_MS,
  buildAuthenticationOptions,
  buildRegistrationOptions,
} from './lib/options';
export type {
  AttestationConveyancePreference,
  AuthenticationOptionsInput,
  AuthenticationOptionsJson,
  AuthenticatorAttachment,
  AuthenticatorSelectionCriteriaInput,
  CredentialDescriptorInput,
  RegistrationOptionsInput,
  RegistrationOptionsJson,
  ResidentKeyRequirement,
  UserVerificationRequirement,
} from './lib/options';

export {
  EXPECTED_TOKEN_BINDING_STATUSES,
  checkClientData,
  parseClientDataJson,
} from './lib/client-data';
export type {
  ClientDataExpectations,
  ClientDataType,
  ParsedClientData,
  TokenBinding,
} from './lib/client-data';

export { parseAuthenticatorData } from './lib/authenticator-data';
export type { AuthenticatorDataFlags, ParsedAuthenticatorData } from './lib/authenticator-data';

export {
  AUTHENTICATOR_ATTACHMENTS,
  AUTHENTICATOR_TRANSPORTS,
  parseAuthenticationCredentialJson,
  parseRegistrationCredentialJson,
} from './lib/credential';
export type {
  AuthenticatorAttachment as CredentialAuthenticatorAttachment,
  ParsedAuthenticationCredential,
  ParsedAuthenticationResponse,
  ParsedRegistrationCredential,
  ParsedRegistrationResponse,
} from './lib/credential';

export { aaguidToString, parseBackupFlags } from './lib/attestation';
export type {
  AttestedCredentialData,
  CredentialDeviceType,
  ParsedAttestation,
  ParsedBackupFlags,
} from './lib/attestation';

export {
  checkCredentialShape,
  checkSignCount,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from './lib/verification';
export type {
  CryptoHooks,
  HashHook,
  VerifiedAuthentication,
  VerifiedRegistration,
  VerifyAuthenticationInput,
  VerifyRegistrationInput,
} from './lib/verification';

export {
  startAuthentication,
  startRegistration,
  verifyPasskeyAuthentication,
  verifyPasskeyRegistration,
} from './lib/ceremony';
export type {
  StartAuthenticationInput,
  StartRegistrationInput,
  VerifyPasskeyAuthenticationInput,
  VerifyPasskeyRegistrationInput,
} from './lib/ceremony';

export {
  MISSING_REGISTRATION_MESSAGE,
  assertRegistrationProvided,
  decodeStoredPublicKey,
  encodeCredentialIdentifier,
  encodeStoredPublicKey,
  planPasskeyCreation,
} from './lib/registration';
export type { PasskeyCreationPlan, RegistrationVerification } from './lib/registration';

export {
  CREDENTIAL_TYPE_WEBAUTHN,
  UNKNOWN_PASSKEY_MESSAGE,
  checkPasskeyCredentials,
  parseWebauthnCredentialResponse,
  resolvePasskeyLogin,
} from './lib/passkey-credential';
export type {
  CheckPasskeyCredentialsInput,
  PasskeyAuthResult,
  PasskeyCredential,
  StoredPasskey,
} from './lib/passkey-credential';

export {
  AUTH_METHOD_WEBAUTHN,
  addSessionTokenFields,
  canDeletePasskey,
  getAuthMethods,
  planDeletePasskey,
} from './lib/users';
export type { DeletePasskeyPlan } from './lib/users';

export {
  IDENTITY_CHECK_PASSKEY_METHOD,
  INCORRECT_PASSKEY_MESSAGE,
  SECURITY_CONTROL_ACTION_NAME,
  buildPasskeyIdentityCredential,
  checkPasskeyIdentity,
  defaultAuthMethod,
  planUsePasswordAction,
} from './lib/identity-check';
export type { UsePasswordAction, UsePasswordPlan } from './lib/identity-check';

export {
  CREATE_PASSKEY_ACTION_NAME,
  RENAME_PASSKEY_ACTION_NAME,
  buildCreatePasskeyAction,
  buildRenamePasskeyAction,
} from './lib/actions';
export type { PasskeyWindowAction } from './lib/actions';
