# Auth TOTP mail

## Scope

Odoo 20 `auth_totp_mail` is the auto-installed bridge that adds a mail-based
second factor on top of `auth_totp`: it invites users to enable 2FA, mails a
one-hour code when a login needs it, and sends security notifications on
secret, device and connection changes. Its Python side is
`models/res_users.py` (214 lines), `models/res_config_settings.py` (31),
`models/auth_totp_device.py` (29), `models/ir_http.py` (16) and
`controllers/home.py` (32); `controllers/main.py` is a 9-line JSON route. The
rest is presentation: mail templates, views, a QWeb notification template, the
check-identity webclient service and translations.

This slice adds the pure behavior in `packages/addon-auth-totp-mail`: one root
entry point, `packages/addon-auth-totp-mail/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-auth-totp-mail` sits in tier 3, above
`addon-mail` (tier 2, an Odoo dependency) and level with
`addon-iap-mail`. The package imports no addon today because its functions
take plain values.

`auth_totp` itself is not ported yet. The two pure primitives the mail flows
need, `hotp` and `TOTP.match`, are included privately in
`lib/hotp.ts` from `addons/auth_totp/models/totp.py`; when an
`addon-auth-totp` package lands they should move there. Storage already
exists: `packages/pkg-db/prisma/models/auth_totp/totp.prisma` holds the
trusted-device keys and the last accepted TOTP counter. `auth_totp_mail` adds
no schema of its own.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_totp_mail/` and `addons/auth_totp/`). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-auth-totp-mail` and unit-tested;
it does not mean the ORM wiring, DML, mailing or HTTP around it is ported.
"Ported, verified" means a test in `packages/addon-auth-totp-mail/tests/`
asserts the mapped behavior; expected values come from the Odoo source and its
tests, and the HMAC/HOTP values were cross-checked with CPython's
`hmac`/`hashlib`/`struct`.

## Method mapping

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `write` | `21-38` | `securityUpdateForTotpSecret` | **Ported, verified** for the decision: only a write carrying `totp_secret` notifies, a truthy secret means activation and a falsy one deactivation, both with `suggest_2fa=False`. The ORM write and the mail send are the caller's. Odoo test: `test_security_update_totp_enabled_disabled` asserts both subjects. |
| `authenticate` | `40-48` | `shouldNotifyNewConnection` | **Ported** for the only added behavior, the new-connection notification decision; the authentication itself is the caller's. |
| `_notify_security_new_connection` | `50-67` | `shouldNotifyNewConnection`, `SECURITY_UPDATE_NEW_CONNECTION` | **Ported, verified** for the guard: a request, an e-mail, an MFA type and not a trusted device. Language selection, IP/user-agent and mail sending are the caller's. |
| `_notify_security_setting_update_prepare_values` | `69-78` | `computeSuggest2fa` | **Ported, verified**: `suggest_2fa and not totp_enabled`. The surrounding values dict comes from `mail`. |
| `action_open_my_account_settings` | `80-88` | `buildAccountSettingsAction` | **Ported, verified** for the action dict; the view id is resolved by the caller. |
| `get_totp_invite_url` | `90-91` | `TOTP_INVITE_URL` | **Ported, verified** as the constant. |
| `action_totp_invite` | `93-114` | `selectUsersToInvite`, `buildInviteEmailValues`, `buildInviteNotification` | **Ported, verified** for the user selection (no TOTP secret), the mail values (acting user's formatted e-mail and partner id) and the confirmation toaster. Template lookup and mail sending are the caller's. |
| `_mfa_type` | `116-126` | `computeMfaType` | **Ported, verified**: an earlier method wins; `all_required`, or `employee_required` for an internal user, returns `totp_mail`. The policy and internality are inputs. |
| `_mfa_url` | `128-133` | `computeMfaUrl` | **Ported, verified**: an earlier URL wins, else `/web/login/totp` for `totp_mail`. |
| `_rpc_api_keys_only` | `135-136` | `computeRpcApiKeysOnly` | **Ported, verified**: the mail method forces API keys. Odoo test: `test_totp_rpc_api_keys_only` enables `all_required` and expects password XML-RPC to be refused. |
| `_check_credentials` | `138-156` | `matchTotpMailCode`, `buildTotpMailAuthInfo`, `TOTP_MAIL_CODE_ERROR`, `checkTotpRateLimit` | **Ported, verified** for the mail branch: rate limit on `code_check`, the one-hour window and timestep match, the failure message, and the success dict `{uid, auth_method: 'totp_mail', mfa: 'default'}`. The rate-limit log and its purge are DML (gap). |
| `_get_totp_mail_key` | `158-160` | `totpMailKeyMessage`, `computeTotpMailKey`, `signDatabaseHmac` | **Ported, verified**: SHA-256 HMAC of `repr((scope, message))` keyed by `database.secret`, scope `auth_totp_mail-code`, message `(id, login, login_date)`. `loginDateRepr` is Python's repr of the date, or null for False, because the date is an ORM field. |
| `_get_totp_mail_code` | `162-179` | `isTotpMailCodeAuthorized`, `computeTotpMailCodeForUser`, `computeTotpMailCode`, `totpMailCounter`, `TOTP_MAIL_NO_CODE` | **Ported, verified** for the code: sudo or a pre-authenticated session for this user gets the zero-padded HOTP of the hourly counter, anyone else `000000`. The babel expiration label is i18n (gap). |
| `_send_totp_mail_code` | `181-214` | `checkTotpMailRecipient`, `buildTotpMailCodeContext`, `buildTotpMailCodeEmailValues` | **Ported, verified** for the no-e-mail refusal, the template context (capitalized device/browser, IP, city+country location) and the forced mail values. Rate limiting, template rendering and sending are the caller's. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `auth_totp_enforce`, `auth_totp_policy` | `9-18` | `AUTH_TOTP_POLICY_SELECTION` | **Ported, verified** for the selection map; the transient fields and the `auth_totp.policy` config parameter are schema. |
| `_onchange_auth_totp_enforce` | `20-25` | `onchangeAuthTotpEnforce` | **Ported, verified**: enforcing keeps the policy or defaults to `employee_required`; not enforcing clears it. |
| `get_values` | `27-31` | `computeAuthTotpEnforce` | **Ported, verified**: the enforce flag is whether a policy is configured. |

### `auth_totp.device` and `ir.http` (`models/auth_totp_device.py`, `models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `auth_totp.device.unlink` | `auth_totp_device.py:10-22` | `deviceRemovedContent` | **Ported** for the notification content; the unlink is the caller's. Odoo test: `test_security_update_trusted_device_added_removed` asserts the `Security Update: Device Removed` subject after revoking all devices. |
| `_classify_by_user` | `auth_totp_device.py:24-29` | `classifyDevicesByUser` | **Ported, verified** for grouping by user in first-appearance order. |
| `ir.http._check_identity` | `ir_http.py:11-16` | `normalizeTotpMailCredential`, `pythonInt` | **Ported, verified**: for a `totp_mail` credential the token loses every whitespace and is parsed as an integer; other credentials are untouched. Odoo mutates the dict, the port returns a copy. |

### Controllers (`controllers/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Home.web_totp` | `home.py:11-32` | `planWebTotp` | **Ported, verified** for the decision tree: pass through a non-200 or non-mail response, deny without a pre-authenticated session, else send the code. The send, savepoint and error capture are the caller's. |
| `AuthTOTPMailController.send_totp_mail_code` | `main.py:4-9` | none | **Out of scope**: HTTP route wrapper around `_send_totp_mail_code`. |

### Webclient service (`static/src/services/check_identity/check_identity.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` | `6-15` | `totpMailAuthMethodTemplates` | **Ported, verified** for the two template xmlids. |
| `onChangeAuthMethod` | `16-29` | `shouldRequestTotpMailCode`, `totpMailSendErrorMessage` | **Ported, verified** for the method condition and the error choice (server message when data exists, client fallback otherwise). The rpc call and patch are the caller's. |

### `auth_totp` dependency primitives (`addons/auth_totp/models/`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `hotp` | `totp.py:43-56` | `hotp` | **Ported, verified** against the RFC 4226 appendix D vectors and byte keys. |
| `TOTP.match` | `totp.py:23-41` | `matchTotp` | **Ported, verified** for the window bounds, explicit timestep/window, and the RFC 6238 SHA1 vector at t=59. |
| `_totp_rate_limit`, `_totp_rate_limit_purge` | `res_users.py:120-152` | `checkTotpRateLimit`, `TOTP_RATE_LIMITS`, `TOTP_RATE_LIMIT_MESSAGES` | **Ported, verified** for the count decision and messages (5 per hour). The log table and purge are DML (gap). |

## Gaps

- **Models, tables and DML**: `res.users.totp_secret`/`totp_last_counter`/`totp_enabled`/`totp_trusted_device_ids` are `auth_totp` storage (see `pkg-db`); `auth_totp.device` and `auth.totp.rate.limit.log` rows, the rate-limit log and purge, the device unlink and the mail queue are not ported. `auth_totp_mail` adds no schema.
- **Auth flow and controllers**: the HTTP routes (`/web/login/totp`, `/auth-timeout/send-totp-mail-code`), sessions, cookies, savepoints and the trusted-device credential check are not ported; their decisions are inputs to `planWebTotp` and `shouldNotifyNewConnection`.
- **Mailing and templates**: sending the invite and code mails, `mail_template_totp_invite`, `mail_template_totp_mail_code`, the `mail.account_security_alert` values, the mail layouts, and the QWeb views and assets are not ported.
- **i18n**: translated messages and the babel `format_timedelta` expiration label are not ported; the package returns the English source strings and the caller translates/formats.
- **Auth context**: geoip, the user agent, the request IP, the user language, `database.secret` and the `auth_totp.policy` parameter are caller inputs.
- **`auth_totp`**: the addon is not ported; `hotp`/`matchTotp` live privately here until `addon-auth-totp` exists.

## Unknown

- No differential run against a live Odoo. `auth_totp_mail`'s Python tests are HTTP/tour tests (`test_totp.py`, `test_auth_signup.py`) or mail-mock tests (`test_notify_security_update_totp.py`); only the latter's subject assertions map directly to a ported decision.
- The exact babel expiration text per locale, the rendered template output, and the runtime behavior of the JS service patch are not established here.

## Intentional differences

- Odoo `False` is `null` (or an absent property), and a selection's empty value is `null`.
- `TotpMailError` carries a stable code and the English source message in place of `AccessDenied`/`UserError`; callers map and translate it.
- `_get_totp_mail_key` returns the hex HMAC text; Odoo then `.encode()`s it for HOTP. The HOTP key accepts text, whose UTF-8 bytes are the same ASCII.
- `_get_totp_mail_code` returns only the code; the expiration label is the caller's.
- `_check_identity` returns a copy instead of mutating the credential dict.
- `classifyDevicesByUser` returns plain `{userId, devices}` groups instead of a defaultdict of recordsets.

## Evidence

`odoo-old/addons/auth_totp_mail/` (`models/*.py`, `controllers/*.py`,
`static/src/services/check_identity/check_identity.js`, `data/*.xml`,
`tests/*.py`), `odoo-old/addons/auth_totp/models/{totp,res_users}.py`,
`odoo-old/odoo/tools/misc.py` (`hmac`), and the tests under
`packages/addon-auth-totp-mail/tests/`.
