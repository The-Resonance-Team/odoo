# Auth passkey

## Scope

Odoo 20 `auth_passkey` adds WebAuthn passkeys as a login and identity-check
method: registration and authentication option generation, assertion and
attestation verification through a vendored `webauthn` library, a
`auth.passkey.key` model, `res.users` login/credential overrides, an identity
check extension and Android app-link documents. This slice adds the pure
behavior in `packages/addon-auth-passkey`: one root entry point,
`packages/addon-auth-passkey/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-auth-passkey` sits in tier 2, next to `addon-auth-totp`, above
`addon-base` (tier 1), though the port currently imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_passkey/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-auth-passkey` and unit-tested;
it does not mean the ORM writes, SQL, sessions, controllers, views, security,
static assets or mail around it are ported. `models/*.py`, `mobile_utils.py`
and the vendored helper modules total about 1,500 lines of Python;
`__manifest__.py`, `views/`, `security/`, `static/`, `i18n/` and
`controllers/` stay out of scope.

## Method mapping

### Encoding and credential parsing (`_vendor/webauthn/helpers/`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `bytes_to_base64url` | `bytes_to_base64url.py:4-8` | `bytesToBase64url` | **Ported**: URL-safe Base64 without padding. |
| `base64url_to_bytes` | `base64url_to_bytes.py:4-12` | `base64urlToBytes` | **Ported**: missing and extra padding tolerated, characters outside the alphabet ignored, like Python's `urlsafe_b64decode`. |
| `parse_client_data_json` | `parse_client_data_json.py:11-65` | `parseClientDataJson` | **Ported** for the JSON decode, the required `type`/`challenge`/`origin`, the challenge decode, `crossOrigin` Python truthiness and `tokenBinding` (known statuses kept, unknown statuses ignored, missing status raises). A non-string `challenge`/`origin` raises a named `PasskeyError` where Odoo would raise `TypeError`. |
| `parse_authentication_credential_json` | `parse_authentication_credential_json.py:15-100` | `parseAuthenticationCredentialJson` | **Ported**: required fields with the Odoo messages, `public-key` type, attachment enum, unknown transports dropped, `userHandle` decoded only when a string and rejected otherwise, the final parse failure wrapped. |
| `parse_registration_credential_json` | `parse_registration_credential_json.py:16-97` | `parseRegistrationCredentialJson` | **Ported** for the same rules, plus `transports` (list only, unknown values dropped) and `attestationObject`. |
| `parse_authenticator_data` | `parse_authenticator_data.py:10-106` | `parseAuthenticatorData` | **Ported** for the fixed header: at least 37 bytes, `rpIdHash`, the `up`/`uv`/`be`/`bs`/`at`/`ed` flag bits and the big-endian `signCount`. The CBOR attested credential data and extensions are **caller-supplied** (the caller's parser fills `AttestedCredentialData`). |
| `parse_backup_flags` | `parse_backup_flags.py:14-34` | `parseBackupFlags` | **Ported**: backup eligible means multi-device, and backup state on a single-device credential raises. |
| `aaguid_to_string` | `aaguid_to_string.py:4-27` | `aaguidToString` | **Ported**: 16 bytes as a lowercase GUID string, else a `RangeError`. |
| enums and dataclasses | `structs.py:15-534`, `cose.py:4-79` | string unions, `AUTHENTICATOR_ATTACHMENTS`, `AUTHENTICATOR_TRANSPORTS`, `DEFAULT_SUPPORTED_PUBLIC_KEY_ALGORITHMS`, `COSE_ALGORITHM_NAMES` | **Ported** as types and constants. The dataclasses are the port's plain interfaces. |

### Authentication verification (`authentication/verify_authentication_response.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| credential shape: `id` equals `raw_id`, `type` is `public-key` | `84-91` | `checkCredentialShape` | **Ported** with the Odoo messages. |
| client data parse, ceremony type, challenge, origin list, token binding | `99-127` | `parseClientDataJson`, `checkClientData` | **Ported**. |
| RP ID hash, user presence, required user verification | `129-144` | `verifyAuthenticationResponse` (`expectedRpId`, `requireUserVerification`) | **Ported** with the Odoo messages. The RP ID hash is `sha256(expectedRpId)`, through the caller's hash hook. |
| sign-count replay guard | `146-155` | `checkSignCount` | **Ported**: when either count is positive the new one must be greater. |
| signature base and signature verification | `157-176` | `verifyAuthenticationResponse` | **Ported** for the signed-data construction (`authenticatorData + sha256(clientDataJSON)`) and the failure decision; the actual signature check is **caller-supplied** (`verifySignature`). COSE public-key decoding is **caller-supplied**. |
| `VerifiedAuthentication` return | `178-183` | `VerifiedAuthentication` | **Ported** for `credential_id`, `new_sign_count`, device type and backed-up flag; the client data and parsed authenticator data are also returned. |

### Registration verification (`registration/verify_registration_response.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| credential shape | `107-114` | `checkCredentialShape` | **Ported**. |
| client data checks | `121-149` | `parseClientDataJson`, `checkClientData` | **Ported**, ceremony `webauthn.create`. |
| attestation object parsing | `151-153` | none | **Out of scope / caller-supplied**: CBOR (`parse_attestation_object.py:7-24`). The caller hands `ParsedAttestation` in. |
| RP ID hash, user presence, required user verification | `155-168` | `verifyRegistrationResponse` | **Ported** with the Odoo messages. |
| attested credential data, credential id, public key, AAGUID presence | `171-183` | `verifyRegistrationResponse` | **Ported** with the Odoo messages. |
| supported public key algorithm | `185-197` | `verifyRegistrationResponse` (`supportedPublicKeyAlgorithms`) | **Ported** for the membership decision; decoding the COSE algorithm is the caller's (`AttestedCredentialData.publicKeyAlgorithm`). |
| attestation format decision (`none` must be empty, other formats verified, unsupported format raised, unverified raised) | `199-276` | `verifyRegistrationResponse` (`verifyAttestation`) | **Ported** for the decisions; attestation-statement verification is **caller-supplied**. |
| `VerifiedRegistration` return | `277-288` | `VerifiedRegistration` | **Ported** for credential id/public key, sign count, AAGUID string, format, type, user-verified flag, device type and backed-up flag. |

### Option generation (`authentication/generate_authentication_options.py`, `registration/generate_registration_options.py`, `helpers/options_to_json.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `generate_authentication_options` defaults and validation | `generate_authentication_options.py:11-51` | `buildAuthenticationOptions` | **Ported**: non-empty `rp_id`, 60,000 ms timeout, empty allow list, preferred user verification (Odoo passes required), challenge required from the caller. |
| `generate_registration_options` defaults and validation | `generate_registration_options.py:17-141` | `buildRegistrationOptions` | **Ported**: non-empty `rp_id`/`rp_name`/`user_name`, user id bytes from the caller (Odoo passes `str(user.id)`), display name defaulting to the user name, the nine default COSE algorithms in order, 60,000 ms timeout, empty exclude list, `none` attestation, and `requireResidentKey` forced true when the resident key is required. |
| `options_to_json` | `options_to_json.py:11-124` | `buildAuthenticationOptions`, `buildRegistrationOptions` | **Ported** for the JSON-ready objects (challenge/user id Base64URL, camelCase keys, descriptors, selection, attestation). |
| `generate_challenge`, `generate_user_handle` | `generate_challenge.py`, `generate_user_handle.py` | none | **Out of scope**: randomness. The challenge is a required input; Odoo passes the user id as the user handle. |

### `mobile_utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_app_sha256_cert_fingerprints` | `5-10` | `APP_SHA256_CERT_FINGERPRINTS` | **Ported** constant. |
| `_get_apk_key_hash` | `13-14` | `apkKeyHash` | **Ported**: colons removed, hex decoded, URL-safe Base64, padding stripped. |
| `_VALID_APK_KEY_HASHES` | `17-21` | `VALID_APK_KEY_HASHES` | **Ported**. |
| `_WEB_WELL_KNOW_ANDROID` | `24-36` | `WEB_WELL_KNOWN_ANDROID` | **Ported**: both relations and the app target. |

### `models/auth_passkey_key.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields, unique constraint, `init`, `unlink`, `_compute_public_key`, `_inverse_public_key` | `21-59` | none | **Out of scope**: schema, DDL, raw SQL, logging and ORM computes. |
| `_get_session_challenge` | `61-66` | `takeChallenge` | **Ported**: pop `webauthn_challenge`; a missing or empty value raises the `AccessDenied` message. |
| `_get_allowed_origins` | `68-73` | `originFromBaseUrl`, `hostFromBaseUrl`, `allowedOrigins` | **Ported**: base origin first, APK hashes, then the non-empty `;`-separated config values. Reading `ir.config_parameter` and `get_base_url` is the caller's. |
| `_start_auth` | `75-83` | `startAuthentication` | **Ported**: host options with user verification required and the challenge stored in the session; challenge randomness is the caller's. |
| `_verify_auth` | `85-97` | `verifyPasskeyAuthentication` | **Ported** for the challenge pop, allowed origins, host, user verification and new sign count; hashing/signature check are caller hooks. |
| `_start_registration` | `99-113` | `startRegistration` | **Ported**: rp name `Odoo`, user id string, login, resident key and user verification required, challenge stored. |
| `_verify_registration_options` | `115-128` | `verifyPasskeyRegistration` | **Ported** for the same composition on the attestation side; CBOR/attestation verification are caller hooks. |
| `action_delete_passkey` | `130-147` | `canDeletePasskey`, `planDeletePasskey` | **Ported** for the ownership decision; the write, session-token refresh and denial log are the caller's. |
| `action_rename_passkey` | `149-161` | `buildRenamePasskeyAction` | **Ported** as the action dictionary; resolving the view and the record is the caller's. |
| `AuthPasskeyKeyCreate` fields | `164-168` | none | **Out of scope**: schema. |
| `make_key` | `170-198` | `assertRegistrationProvided`, `planPasskeyCreation` | **Ported** for the non-empty registration assert and the two stored encodings (unpadded credential identifier, padded public key). Verification and the ORM writes are the caller's. |

### `models/res_users.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `auth_passkey_key_ids` field | `14` | none | **Out of scope**: schema. |
| `_get_auth_methods` | `16-21` | `getAuthMethods` | **Ported**: `webauthn` first when a passkey exists, then the base methods. |
| `action_create_passkey` | `23-35` | `buildCreatePasskeyAction` (with `startRegistration`) | **Ported** as the action dictionary; the context registration is built by `startRegistration` and the caller resolves the base URL. |
| `_login` webauthn branch | `37-50` | `resolvePasskeyLogin`, `parseWebauthnCredentialResponse` | **Ported**: parse the response JSON, resolve the login by credential identifier, raise `Unknown passkey` when absent, and put the login on the credential. The SQL lookup is a callback. |
| `_check_credentials` webauthn branch | `52-76` | `checkPasskeyCredentials` | **Ported**: passkey lookup by user and identifier, `Unknown passkey`, verification, the returned `{uid, auth_method, mfa}` and the new sign count. The sign-count write is the caller's; a failed verification propagates the webauthn message (Odoo wraps it in `AccessDenied`). |
| `_get_session_token_fields` | `78-79` | `addSessionTokenFields` | **Ported**: the passkey ids join the token fields. |
| `_get_session_token_query_params` | `81-88` | none | **Out of scope**: SQL. |

### `models/res_users_identitycheck.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `auth_method` selection | `8` | `IDENTITY_CHECK_PASSKEY_METHOD` | **Ported** as the `webauthn` value; the field is schema. |
| `_get_default_auth_method` | `10-15` | `defaultAuthMethod` | **Ported**: a passkey user defaults to `webauthn`, else the base default. |
| `_check_identity` | `17-28` | `buildPasskeyIdentityCredential`, `checkPasskeyIdentity` | **Ported** for the credential dict, the check call and the `AccessDenied` to `UserError` message; the check itself is a callback. |
| `action_use_password` | `30-41` | `planUsePasswordAction` | **Ported** as the state values and action dictionary; writing the wizard is the caller's. |

### Controllers, views and assets

| Odoo 20 piece | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `/auth/passkey/start-auth` | `controllers/main.py:8-18` | none | **Out of scope**: JSON-RPC controller; it calls the ported `startAuthentication`. |
| `/.well-known/assetlinks.json` | `controllers/main.py:20-27` | `WEB_WELL_KNOWN_ANDROID` | **Out of scope** as a route; the document it serves is ported. |
| `/.well-known/webauthn` | `controllers/main.py:29-36` | `allowedOrigins` | **Out of scope** as a route; the origins it serves are ported. |
| manifest, views, security, static JS/SCSS, i18n | `__manifest__.py`, `views/`, `security/`, `static/`, `i18n/` | none | **Out of scope**: UI, assets and authorization wiring. |

## Verified versus unknown

**Verified** by `packages/addon-auth-passkey/tests/` (111 tests across 15
files): Base64URL encode/decode with padding tolerance and hex decoding; APK
key hash and the Android well-known document; origin/path/host parsing and
allowed-origin ordering; session challenge pop and missing-challenge error;
option defaults, descriptor encoding, resident-key implication and validation;
client-data parsing, token binding and every origin/challenge/type check;
authenticator-data flags, sign count, backup flags and AAGUID formatting;
authentication and registration credential parsing including user handle and
transport handling; assertion RP ID/UP/UV/sign-count/signature decisions and
the signed-data construction; registration attested-data, algorithm,
attestation-format and flag decisions; registration value encodings; webauthn
login/credential branches; auth-method defaults, session-token fields, delete
ownership, identity-check error mapping, use-password plan and action
dictionaries; the start/verify ceremony composition. The fixture challenges,
credential ids, public keys and responses are transcribed from
`tests/test_passkey_demo.py`; expected flags and counters were decoded from
those values. No differential run against a live Odoo is included.

**Unknown**: exact translated `AccessDenied`/`UserError` messages beyond the
English source strings, ORM compute/store/depends wiring, the multi-record
`ensure_one` behavior, session and cache behavior around the token, the SQL
query params, CBOR/COSE parsing edge cases, attestation certificate-chain
verification, real signature verification across authenticator algorithms,
browser behavior and the end-to-end login/identity-check flows, views and
assets.

## Intentional differences

- Odoo's `False`/`None` map to `null`; exceptions become `PasskeyError` codes
  so the caller decides whether to raise `AccessDenied`, `UserError` or a
  webauthn error.
- The cryptographic primitives are injected: `sha256` and `verifySignature`
  for assertions, `parseAttestationObject`, `publicKeyAlgorithm` and
  `verifyAttestation` for registrations. The port owns every decision around
  them, not the primitives.
- `parseClientDataJson` rejects a non-string `challenge`/`origin` with a named
  structure error; Odoo would fail later with `TypeError`.
- `resolvePasskeyLogin` returns a copy with `login` instead of mutating the
  credential object. A lookup returning an empty string is treated as found,
  as Odoo treats a returned SQL row; only `null`/`undefined` are "unknown".
- `checkPasskeyCredentials` returns the new sign count instead of writing it,
  and does not catch the verification error: Odoo converts
  `InvalidAuthenticationResponse` to `AccessDenied` with the same message.
- Python truthiness is used for `crossOrigin` (an empty list or object is
  false), not JavaScript truthiness.
- The unsupported-algorithm message renders the numeric COSE ids
  (`[-7, ...]`) rather than Python enum reprs.
- `userHandle` is parsed and validated but never matched against a user: the
  Odoo 20 addon does not check it.
- `requireResidentKey` defaults to `false` in the emitted selection, as the
  vendored struct does, and is forced to `true` for a required resident key.

## Evidence

`odoo-old/addons/auth_passkey/models/auth_passkey_key.py`,
`models/res_users.py`, `models/res_users_identitycheck.py`,
`mobile_utils.py`, `controllers/main.py`, the vendored
`_vendor/webauthn/{authentication,registration,helpers}/*.py`,
`tests/test_passkey_demo.py`, and the tests under
`packages/addon-auth-passkey/tests/`.