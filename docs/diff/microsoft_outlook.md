# Microsoft Outlook

## Scope

Odoo 20 `microsoft_outlook` adds Outlook/Office365 OAuth2 to `ir.mail_server`
(outgoing SMTP) and `fetchmail.server` (incoming IMAP) through the
`microsoft.outlook.mixin`, plus the OAuth controller, config settings and the
`res.users` personal-mail setup hook. This slice adds the pure behavior in
`packages/addon-microsoft-outlook`: one root entry point,
`packages/addon-microsoft-outlook/index.ts`, with `lib/` private. Tests import
only that root file.

The port covers the pure decisions in
`addons/microsoft_outlook/models/microsoft_outlook_mixin.py`,
`addons/microsoft_outlook/models/ir_mail_server.py`,
`addons/microsoft_outlook/models/fetchmail_server.py`,
`addons/microsoft_outlook/models/res_users.py`,
`addons/microsoft_outlook/models/res_config_settings.py` and
`addons/microsoft_outlook/controllers/main.py`. The HTTP requests to Microsoft
and IAP, the IMAP/SMTP connections, ORM reads/writes, the bus, views, templates,
translations, access rules and manifest data stay in the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-microsoft-outlook` and
unit-tested; it does not mean the HTTP transport, ORM wiring, DB side effects
or mail delivery around it are ported.

## Method mapping

### `microsoft.outlook.mixin` (`models/microsoft_outlook_mixin.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_OUTLOOK_SCOPE` / `_DEFAULT_OUTLOOK_IAP_ENDPOINT` | `33-35` | `OUTLOOK_SMTP_SCOPE`, `OUTLOOK_IMAP_SCOPE`, `DEFAULT_OUTLOOK_IAP_ENDPOINT`, `buildOutlookScope` | **Ported**: the model scopes and default IAP endpoint are constants; the full scope is `openid email offline_access https://outlook.office.com/User.read <model scope>`. |
| `OUTLOOK_TOKEN_REQUEST_TIMEOUT` / `OUTLOOK_TOKEN_VALIDITY_THRESHOLD` | `22-23` | `OUTLOOK_TOKEN_REQUEST_TIMEOUT`, `OUTLOOK_TOKEN_VALIDITY_THRESHOLD` | **Ported**. |
| `active`, token fields, `microsoft_outlook_uri` | `37-41` | none | **Out of scope**: ORM fields, storage and field compute. |
| `_compute_outlook_uri` | `43-76` | `computeOutlookUri` | **Ported** for one record's URI: parameter order, `url_join` redirect, `json.dumps` state (`id`, `csrf_token`) and null when unconfigured (`get_base_url`/`_get_microsoft_endpoint` are caller-supplied). The field compute/write is out of scope. |
| `open_microsoft_outlook_uri` admin/email guards | `78-95` | `planOpenOutlookUri` | **Ported** as the decision and messages. `is_admin` and `email_normalize` are core helpers the caller supplies; email normalization itself is not re-ported (**Gap**). |
| `open_microsoft_outlook_uri` credential branch | `86-137` | `planOpenOutlookUri`, `planOutlookIapResponse` | **Ported**: local authorize URI when configured, community configuration error, enterprise IAP request (URL, parameters, timeout), IAP error mapping and the final missing-URL error. The HTTP GET, response JSON and action dispatch are out of scope; the contact-failure text is `OUTLOOK_IAP_CONTACT_ERROR`. |
| `_fetch_outlook_refresh_token` | `139-152` | `parseAuthorizationCodeTokenResponse` | **Ported** for the response mapping (refresh token, access token, `now + expires_in`); the HTTP round-trip is out of scope. An absent JSON key maps to null where Odoo raises `KeyError` (**Gap**, documented). |
| `_fetch_outlook_access_token` | `154-180` | `chooseAccessTokenSource`, `parseAccessTokenResponse` | **Ported** for the direct-vs-IAP branch and the response mapping (refresh, access, id_token, expiration); the requests are out of scope. |
| `_fetch_outlook_token` | `182-200` | `buildOutlookTokenRequest` | **Ported** for the POST URL, form data (grant-specific values last) and timeout. The HTTP call and the `!response.ok` `UserError` are out of scope (`OUTLOOK_TOKEN_FETCH_ERROR`). |
| `_fetch_outlook_access_token_iap` | `202-230` | `buildOutlookIapAccessTokenRequest` | **Ported** for the GET URL (configured endpoint or default), query parameters and timeout. HTTP, the error branch and the IAP error mapping stay with the caller. The success response shape is **unknown**: Odoo returns it and unpacks it as a 4-tuple at `:175-180`. |
| `_raise_iap_error` | `232-233` | `getIapErrorMessage` | **Ported** as the message decision; raising `UserError` is the caller's. |
| `_generate_outlook_oauth2_string` | `235-258` | `decideAccessToken`, `generateOauth2String`, `formatOauth2String` | **Ported**: the strict `<` threshold, the fetch/reuse log line with floor-divided minutes, and the SASL string. The token write and logger call are returned as data. Missing refresh token is reported as `missingRefreshToken` (Odoo raises `UserError`). |
| `_get_outlook_csrf_token` | `260-274` | `buildOutlookCsrfMessage`, `computeOutlookCsrfToken` | **Ported**: `repr((scope, (model, id)))` and HMAC-SHA256 hex keyed by the database secret (caller-supplied). The `env(su=True)` escalation and the config read are out of scope. |
| `_get_microsoft_endpoint` | `276-279` | `resolveMicrosoftEndpoint`, `OUTLOOK_DEFAULT_ENDPOINT` | **Ported** as the default/override decision. |

### `ir.mail_server` (`models/ir_mail_server.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `smtp_authentication` selection | `16-18` | none | **Out of scope**: field definition. |
| `_compute_smtp_authentication_info` | `19-26` | `computeSmtpAuthenticationInfo` | **Ported**: the exact Outlook text for Outlook servers, the base text for others; the field write is out of scope. |
| `_onchange_encryption` | `52-57` | `shouldRunEncryptionOnchange` | **Ported**: the base onchange runs for every authentication except Outlook. |
| `_onchange_smtp_authentication_outlook` | `59-69` | `computeSmtpAuthenticationOnchange` | **Ported**: Outlook forces `smtp.outlook.com`, `starttls_strict`, 587; another type clears the three Outlook token fields. |
| `_on_change_smtp_user_outlook` | `70-74` | `computeFromFilterOnchange` | **Ported**: the Outlook filter follows the username; other servers are untouched. |
| `_check_use_microsoft_outlook_service` | `28-50` | `validateOutlookMailServer` | **Ported**: the password, connection-security and username checks in Odoo's order with the exact messages, including curly quotes. Odoo raises on the first failure; the port returns it. |
| `_smtp_login__` | `75-83` | `usesOutlookSmtpLogin`, `buildSmtpXoauth2Command` | **Ported** for the branch (one Outlook server) and the `AUTH XOAUTH2 <base64>` command; `connection.ehlo()` and `docmd` are out of scope. |
| `_get_personal_mail_servers_limit` | `85-97` | `getPersonalMailServerLimit` | **Ported**: Outlook returns the configured per-minute limit or 10; non-Outlook defers to base (null). |

### `fetchmail.server` (`models/fetchmail_server.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `server_type` selection | `16` | none | **Out of scope**: field definition. |
| `_compute_server_type_info` | `18-24` | `computeServerTypeInfo` | **Ported**: the exact Outlook text, base text otherwise. |
| `_check_use_microsoft_outlook_service` | `25-30` | `validateOutlookFetchmailServer` | **Ported**: SSL required for Outlook, with the exact message; Odoo raises, the port returns it. |
| `onchange_server_type` | `31-43` | `computeServerTypeOnchange` | **Ported**: `imap.outlook.com`, SSL, 993 for Outlook; another type clears the three Outlook token fields. |
| `_imap_login__` | `45-56` | `usesOutlookImapLogin`, `buildImapXoauth2Authenticator` | **Ported** for the branch and the `XOAUTH2` authenticator that answers every challenge with the SASL argument; the connection, `select('INBOX')` and the base login are out of scope. |
| `_get_connection_type` | `58-64` | `getOutlookConnectionType` | **Ported**: Outlook is IMAP; null defers to the base implementation. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `outgoing_mail_server_type` selection | `9-12` | none | **Out of scope**: field definition. |
| `_get_mail_server_values` | `14-23` | `computeMailServerValues` | **Ported**: for Outlook the SMTP host (`smtp-mail.outlook.com`) and authentication override the base values (Python `|=`), other types keep the base values unchanged. Note the host differs from `ir.mail_server`'s `smtp.outlook.com` (matches Odoo source). |
| `_get_mail_server_setup_end_action` | `24-29` | `isOutlookSetupEndAction` | **Ported** as the branch decision; calling `open_microsoft_outlook_uri` is the caller's. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `microsoft_outlook_client_identifier`, `microsoft_outlook_client_secret` | `10-11` | `OUTLOOK_CLIENT_ID_PARAM`, `OUTLOOK_CLIENT_SECRET_PARAM` | **Ported** as the `config_parameter` keys; the settings fields and view are out of scope. |

### `MicrosoftOutlookController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| route paths `/microsoft_outlook/confirm`, `/microsoft_outlook/iap_confirm` | `20`, `56` | `OUTLOOK_CONFIRM_PATH`, `OUTLOOK_IAP_CONFIRM_PATH` | **Ported** as constants; HTTP routing is out of scope. |
| error branch | `28-35` | `OUTLOOK_OAUTH_ERROR_REDIRECT` | **Ported** as the redirect constant; template rendering and the `error_description` passthrough are out of scope. |
| state decoding | `37-45` | `parseOutlookOauthState` | **Ported**: `json.loads` then the three keys; any failure is a Forbidden in Odoo and null here. The port also folds in the later `int(rec_id)`/`consteq` rejections (**Gap** for their exact exception type). |
| `_get_outlook_record` CSRF guard | `71-90` | `isValidOutlookCsrfToken` | **Ported** for the guard (empty or unequal token rejected, ASCII `hmac.compare_digest` semantics); the model/record lookup is ORM and out of scope. |
| `_check_email_and_redirect_to_outlook_record` | `92-127` | `checkOutlookEmailMatch`, `planOutlookTokenStorage`, `decodeIdTokenPayload`, `extractEmailFromIdToken` | **Ported** for the applicability condition, id_token payload decode/email extraction, the mismatch message, and the write values (`active`, both tokens, expiration). The token refresh HTTP call and ORM write are out of scope; email normalization is caller-supplied (**Gap**). |
| `_get_redirect_url` | `129-142` | `computeOutlookRedirectUrl` | **Ported**: record form for an admin on a non-personal server, user preferences otherwise. |

## Notes and unknowns

- `tests/test_fetchmail_outlook.py` (2 tests: XOAUTH2 connect and the password
  constraint) is the only upstream test. Its XOAUTH2/constraint decisions are
  covered by `xoauth2.test.ts` and `fetchmail-server.test.ts`. No differential
  run against a live Odoo is included.
- The IAP access-token response shape is unknown: `_fetch_outlook_access_token_iap`
  returns the decoded JSON and `_fetch_outlook_access_token` expects a 4-tuple
  when used directly (refresh, access, id_token, expiration). The port exposes
  the request builder and the direct-OAuth response mapping but does not claim
  the IAP mapping.
- `email_normalize` and `get_base_url` are base helpers; the port takes their
  results as inputs instead of re-porting them.
- The `requests` transport, logging, exception classes, ORM reads/writes, cron
  and the views/templates are infrastructure and stay outside the package.
- Odoo's `get_iap_error_message` is imported from `google_gmail.tools`; the
  port keeps an equivalent pure mapping locally to avoid a cross-addon
  dependency for a tiny pure function.
