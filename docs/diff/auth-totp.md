# Auth TOTP

## Scope

Odoo 20 `auth_totp` adds time-based one-time passwords (TOTP) as a second
factor: a HOTP/TOTP primitive, secret generation and normalization on
`res.users`, a setup wizard, a login controller and trusted-device cookies
backed by `res.users.apikeys`. This slice adds the pure behavior in
`packages/addon-auth-totp`: one root entry point,
`packages/addon-auth-totp/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-auth-totp` sits in tier 2, above `addon-base` (tier 1), though the port
currently imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_totp/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-auth-totp` and unit-tested; it
does not mean the ORM writes, SQL, sessions, controllers, views, security or
mail around it are ported. `models/` and `wizard/` total 453 lines of Python;
`__manifest__.py`, `data/`, `views/`, `security/` and `controllers/` stay out
of scope.

## Method mapping

### TOTP primitives (`models/totp.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TOTP_SECRET_SIZE`, `ALGORITHM`, `DIGITS`, `TIMESTEP` | `8-17` | `TOTP_SECRET_SIZE`, `TOTP_ALGORITHM`, `TOTP_DIGITS`, `TOTP_TIMESTEP` | **Ported** constants. |
| `TOTP.match` | `23-41` | `matchTotp` | **Ported**, verified against RFC 4226 counter codes and RFC 6238 SHA-1 timestamps, the t-window/t+window counter bounds, a zero window and a custom timestep. |
| `hotp` | `43-56` | `hotp` | **Ported**, verified against all ten RFC 4226 appendix D vectors and the counter range `struct.pack(">Q")` allows. |

The base32 codec is private (`lib/base32.ts`) and mirrors Python's
`base64.b32decode`: uppercase only, padding must complete a multiple of 8
characters, leftover bits are ignored.

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `totp_secret`, `totp_last_counter`, `totp_enabled`, `totp_trusted_device_ids` fields | `33-36` | none | **Out of scope**: schema and storage. |
| `init` | `38-41` | none | **Out of scope**: DDL on `res_users`. |
| `_mfa_type` | `43-48` | `computeMfaType` | **Ported**, verified for a base answer, totp enabled and totp disabled. |
| `_mfa_url` | `50-55` | `computeMfaUrl` | **Ported**, verified for a base URL, the totp page and another type. |
| `_compute_totp_enabled` | `57-64` | `computeTotpEnabled` | **Ported** for the access filter and the secret truthiness. The multi-record prefetch and the ORM cache are the caller's. |
| `_rpc_api_keys_only` | `66-69` | `usesApiKeysOnly` | **Ported**, verified for both operands. |
| `_get_session_token_fields` | `71-72` | `computeSessionTokenFields` | **Ported**: the secret is added to the base set. |
| `_check_credentials` (totp branch) | `74-96` | `checkTotpCredentials` | **Ported** for the match, the reuse guard (a last counter of 0 is falsy) and the returned auth dict. The rate-limit calls are mapped below; writing `totp_last_counter` and raising `AccessDenied` are the caller's. |
| `_totp_try_setting` | `98-118` | `trySettingTotp` | **Ported** for the enabled/self guards, the compress+upper normalization, the code match and the counter result. The writes and session-token refresh are the caller's. |
| `_totp_rate_limit` | `120-143` | `TOTP_RATE_LIMITS`, `isTotpRateLimited`, `totpRateLimitMessage` | **Ported** for the limits and the block decision; the row count/create, the IP and the `AccessDenied` are the caller's. |
| `_totp_rate_limit_purge` | `145-152` | none | **Out of scope**: DML. |
| `action_totp_disable` | `154-179` | `canDisableTotp`, `buildTotpDisabledAction` | **Ported** for the permission decision and the notification action; the writes, device revocation and session refresh are the caller's. |
| `action_totp_enable_wizard` | `181-205` | `planTotpEnableWizard`, `generateTotpSecret` | **Ported** for the guard messages and the secret bytes/grouping; creating the wizard record and the window action is the caller's. |
| `revoke_all_devices`, `_revoke_all_devices` | `207-212` | none | **Out of scope**: DML. |
| `change_password` | `214-217` | none | **Out of scope**: DML wrapper. |
| `_compute_totp_secret` | `219-225` | none | **Out of scope**: raw SQL. |
| `_inverse_token` | `227-231` | none | **Out of scope**: raw SQL. |
| `_totp_enable_search` | `233-242` | `totpEnableSearchDomain` | **Ported** for the operator check, the both-states tautology (Python equality, so 1/0 count as True/False), the secret-present domain and the access restriction. Building/executing the domain or SQL is the caller's. |

### Trusted devices (`models/auth_totp.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_generate` | `20-24` | none | **Out of scope**: SQL insert and cache invalidation. |
| `_check_credentials_for_uid` | `26-29` | `checkDeviceCredentialsForUid` | **Ported**, including the `uid` assertion. Verified for a matching, another and a missing user. |
| `_get_trusted_device_age` | `31-38` | `getTrustedDeviceAgeSeconds` | **Ported**: `icp.get_int` value in seconds, ninety days when missing or not positive. Verified for missing, null, zero, negative and positive values. |

### Setup wizard (`wizard/auth_totp_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| wizard fields | `24-31` | none | **Out of scope**: schema. |
| `_compute_qrcode` | `33-55` | `buildTotpKeyUri` | **Ported** for the otpauth URI: label quoting with colon kept, form-encoded query in dict order, compressed secret, `SHA1`/`6`/`30`. Verified for spaces, reserved characters and UTF-8. The QR PNG (`qrcode`) is **out of scope**. |
| `enable` | `57-74` | `parseVerificationCode`, `planTotpEnable` | **Ported** for the integer parse and its message, the `_totp_try_setting` call and the success notification. Clearing the secret and the ORM are the caller's. |

### Login controller (`controllers/home.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TRUSTED_DEVICE_COOKIE`, `TRUSTED_DEVICE_AGE_DAYS` | `12-13` | `TRUSTED_DEVICE_COOKIE`, `TRUSTED_DEVICE_AGE_DAYS` | **Ported** constants. |
| route, session/redirect guards | `17-31` | none | **Out of scope**: controller and session. |
| GET trusted-device auto-login | `32-42` | `isTrustedDeviceLogin` | **Ported** for the GET + cookie + uid-match decision; finalizing the session and redirecting are the caller's. Verified for GET, POST, no cookie and another user. |
| POST token verification | `44-55` | `normalizeTotpToken`, `checkTotpCredentials` | **Ported** for the whitespace/int parse and the credential check; `_assert_can_auth`, the error rendering and the session update are the caller's. |
| remember-device branch | `61-82` | `buildTrustedDeviceName`, `getTrustedDeviceAgeSeconds`, `trustedDeviceCookieOptions` | **Ported** for the name, the age and the cookie options (`max_age`, `HttpOnly`, `SameSite=Lax`); device creation and setting the cookie are the caller's. |
| render the form | `87-93` | none | **Out of scope**: QWeb template. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_identity` | `11-14` | `normalizeTotpToken` | **Ported** for totp credentials: whitespace removed, decimal integer parsed. Throws `TotpError` with code `invalid-code-format` where Python raises `ValueError`. |

### Rate-limit log (`models/auth_totp_rate_limit_log.py`)

| Odoo 20 definition | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields, selection and index | `1-14` | none | **Out of scope**: schema. The decision it feeds is ported in `rate-limit.ts`. |

The manifest, data action, views, templates, assets and access rules are
**out of scope** as UI and authorization wiring.

## Verified versus unknown

**Verified** by `packages/addon-auth-totp/tests/` (62 tests across eight
files): HOTP against all ten RFC 4226 vectors, TOTP window boundaries and RFC
6238 timestamps, secret compression/normalization/grouping and the 160-bit
default, credential success/invalid/reuse with the falsy last counter,
enable-setting guards and normalization, the enabled filter, MFA type/url,
API-key-only RPC, session token fields, disable permission, rate limit
thresholds and messages, trusted-device age fallback, credential uid check,
device name, cookie options and GET auto-login, key URI quoting and the enable
search decisions. Expected values are transcribed from the Odoo source and
from RFC 4226/6238; no differential run against a live Odoo is included.

**Unknown**: exact translated `AccessDenied`/`UserError` messages beyond the
English source strings, ORM compute/store/depends wiring and cache behavior,
multi-record `ensure_one` behavior, the SQL domain and its negation by the
ORM, rate-limit row timing and IP handling, device key hashing and expiration,
session-token recomputation, cookie behavior in real browsers, QR PNG bytes,
views and the login flow end to end.

## Intentional differences

- Odoo's `False`/`None` map to `null`; exceptions become `TotpError` codes or
  result unions (`kind: 'invalid' | 'reuse' | 'rejected'`) so the caller decides
  whether to raise `AccessDenied` or `UserError`.
- Odoo returns action dictionaries; the port returns the same plain objects
  typed.
- Python `int()` also accepts Unicode decimal digits; the port parses the
  ASCII grammar (optional sign, digits with single underscores) and documents
  the Unicode-digit forms as a gap. Surrounding whitespace is already removed
  by the callers' `re.sub(r'\s', '')`.
- `buildTrustedDeviceName` renders a missing GeoIP country as an empty string;
  Odoo would interpolate `None`. GeoIP provides both in practice.
- A non-finite configured trusted-device age falls back to the default; Odoo
  cannot hold such a value in an integer config parameter.
- `computeTotpEnabled` models one record; Odoo's recordset loop and prefetch
  are the caller's.

## Evidence

`odoo-old/addons/auth_totp/models/totp.py`, `models/res_users.py`,
`models/auth_totp.py`, `models/ir_http.py`,
`models/auth_totp_rate_limit_log.py`, `wizard/auth_totp_wizard.py`,
`controllers/home.py`, `tests/test_totp.py`, and the tests under
`packages/addon-auth-totp/tests/`.
