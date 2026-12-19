# Google Gmail

## Scope

Odoo 20 `google_gmail` is a hidden, auto-installed addon that extends `mail`'s
mail servers with Gmail OAuth credentials. Its behavior lives in
`models/google_gmail_mixin.py` (276 lines: the OAuth mixin), `models/ir_mail_server.py`
(78), `models/fetchmail_server.py` (59), `models/res_users.py` (28),
`models/res_config_settings.py` (11), `controllers/main.py` (139) and `tools.py` (6).
The views, i18n files and static assets are not behavior.

The rewrite adds `packages/addon-google-gmail`: one root entry point,
`packages/addon-google-gmail/index.ts`, with `lib/` private. Tests import only
that root file. `.dependency-cruiser.cjs` declares it in tier 3 next to
`addon-iap-mail`: Odoo's manifest depends on `mail` (tier 2) even though the
ported helpers currently import no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/google_gmail/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-google-gmail` and unit-tested; it
does not mean the network call, ORM read/write, cron, HTTP route or view around
it is ported. The task brief mentions Gmail message/thread payload
normalization, header parsing and attachment decisions: the pinned addon has
none of those (message handling lives in `mail`, ported as `addon-mail`), so
there was nothing of that kind to port.

## Method mapping

### `google.gmail.mixin` (`models/google_gmail_mixin.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `GMAIL_TOKEN_REQUEST_TIMEOUT` | `16` | `GMAIL_TOKEN_REQUEST_TIMEOUT` | **Ported**: value 5. |
| `GMAIL_TOKEN_VALIDITY_THRESHOLD` | `18-20` | `GMAIL_TOKEN_VALIDITY_THRESHOLD` | **Ported**: timeout + 5 = 10. |
| `_SERVICE_SCOPE` | `30-32` | `GMAIL_SERVICE_SCOPE` | **Ported**: exact scope string. |
| `_DEFAULT_GMAIL_IAP_ENDPOINT` | `33` | `DEFAULT_GMAIL_IAP_ENDPOINT` | **Ported**. |
| `active`, token fields, `google_gmail_uri` | `35-40` | none | **Out of scope**: ORM fields, storage and field compute. |
| `_compute_gmail_uri` | `42-67` | `computeGmailUri` | **Ported** for one record's URI: parameter order, `url_join` redirect, `json.dumps` state (`id or False`, CSRF only with an id) and null when unconfigured (`get_base_url` is caller-supplied). The field compute/write is out of scope. Tested against CPython's exact encoded URI in `gmail-uri.test.ts`. |
| `open_google_gmail_uri` admin/email guards | `76-83` | `planOpenGmailUri` | **Ported** as the decision and messages. `is_admin` and `email_normalize` are core helpers the caller supplies; email normalization itself is not re-ported (**Gap**). `oauth-callback` and `gmail-uri` tests cover the branches. |
| `open_google_gmail_uri` credential branch | `85-136` | `planOpenGmailUri`, `planGmailIapResponse` | **Ported**: local authorize URI when configured, community configuration error, enterprise IAP request (URL, parameters, timeout), IAP error mapping and the final missing-URL error. The HTTP GET, response JSON and action dispatch are out of scope; the contact-failure text is `GMAIL_IAP_CONTACT_ERROR`. |
| `_fetch_gmail_refresh_token` | `138-150` | `parseAuthorizationCodeTokenResponse` | **Ported** for the response mapping (refresh token, access token, `now + expires_in`); the HTTP round-trip is out of scope. An absent JSON key maps to null where Odoo raises `KeyError` (**Gap**, documented in the doc comment). |
| `_fetch_gmail_access_token` | `152-169` | `chooseAccessTokenSource`, `parseAccessTokenResponse` | **Ported** for the direct-vs-IAP branch and the response mapping; the requests are out of scope. |
| `_fetch_gmail_token` | `171-200` | `buildGmailTokenRequest` | **Ported** for the POST URL, form data (grant-specific values last) and timeout. The HTTP call and the `!response.ok` `UserError` are out of scope (`GMAIL_TOKEN_FETCH_ERROR`). |
| `_fetch_gmail_access_token_iap` | `202-229` | `buildGmailIapAccessTokenRequest` | **Ported** for the GET URL (configured endpoint or default), query parameters and timeout. HTTP, the error branch and the IAP error mapping stay with the caller. The success response shape is **unknown**: Odoo returns it and unpacks it as a pair at `:248`. |
| `_raise_iap_error` | `231-232` | `getIapErrorMessage` | **Ported** as the message decision; raising `UserError` is the caller's. |
| `_generate_oauth2_string` | `234-263` | `decideAccessToken`, `generateOauth2String`, `formatOauth2String` | **Ported**: the strict `<` threshold, the fetch/reuse log line with floor-divided minutes, and the SASL string. The cases of `tests/test_google_gmail.py` are mirrored in `oauth.test.ts`. The token write and logger call are returned as data. |
| `_get_gmail_csrf_token` | `265-276` | `buildGmailCsrfMessage`, `computeGmailCsrfToken` | **Ported**: `repr((scope, (model, id)))` and HMAC-SHA256 hex keyed by the database secret (caller-supplied). The `env(su=True)` escalation and the config read are out of scope. The expected digest was computed with CPython (`csrf.test.ts`). |

### `ir.mail_server` (`models/ir_mail_server.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `smtp_authentication` selection | `16-18` | none | **Out of scope**: field definition. |
| `_compute_smtp_authentication_info` | `20-26` | `computeSmtpAuthenticationInfo` | **Ported**: the exact Gmail text for Gmail servers, the base text for others; the field write is out of scope. |
| `_onchange_encryption` | `28-33` | `shouldRunEncryptionOnchange` | **Ported**: the base onchange runs for every authentication except Gmail. |
| `_onchange_smtp_authentication_gmail` | `35-44` | `computeSmtpAuthenticationOnchange` | **Ported**: Gmail forces `smtp.gmail.com`, `starttls_strict`, 587; another type clears the three Gmail token fields. |
| `_on_change_smtp_user_gmail` | `46-50` | `computeFromFilterOnchange` | **Ported**: the Gmail filter follows the username; other servers are untouched. |
| `_check_use_google_gmail_service` | `52-69` | `validateGmailMailServer` | **Ported**: the password, connection-security and username checks in Odoo's order with the exact messages, including the curly quotes. Odoo raises on the first failure; the port returns it. |
| `_smtp_login__` | `71-78` | `usesGmailSmtpLogin`, `buildSmtpXoauth2Command` | **Ported** for the branch (one Gmail server) and the `AUTH XOAUTH2 <base64>` command; `connection.ehlo()` and `docmd` are out of scope. The base64 value was produced with CPython (`xoauth2.test.ts`). |

### `fetchmail.server` (`models/fetchmail_server.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `server_type` selection | `12` | none | **Out of scope**: field definition. |
| `_compute_server_type_info` | `14-20` | `computeServerTypeInfo` | **Ported**: the exact Gmail text, base text otherwise. |
| `_check_use_google_gmail_service` | `22-26` | `validateGmailFetchmailServer` | **Ported**: SSL required for Gmail, with the exact message; Odoo raises, the port returns it. |
| `onchange_server_type` | `28-39` | `computeServerTypeOnchange` | **Ported**: `imap.gmail.com`, SSL, 993 for Gmail; another type clears the three Gmail token fields. |
| `_imap_login__` | `41-52` | `usesGmailImapLogin`, `buildImapXoauth2Authenticator` | **Ported** for the branch and the `XOAUTH2` authenticator that answers every challenge with the SASL argument; the connection, `select('INBOX')` and the base login are out of scope. |
| `_get_connection_type` | `54-59` | `getGmailConnectionType` | **Ported**: Gmail is IMAP; null defers to the base implementation. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `outgoing_mail_server_type` selection | `9-12` | none | **Out of scope**: field definition. |
| `_get_mail_server_values` | `14-22` | `computeMailServerValues` | **Ported**: for Gmail the SMTP host and authentication override the base values (Python `|=`), other types keep the base values unchanged. |
| `_get_mail_server_setup_end_action` | `24-28` | `isGmailSetupEndAction` | **Ported** as the branch decision; calling `open_google_gmail_uri` is the caller's. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `google_gmail_client_identifier`, `google_gmail_client_secret` | `10-11` | `GMAIL_CLIENT_ID_PARAM`, `GMAIL_CLIENT_SECRET_PARAM` | **Ported** as the `config_parameter` keys; the settings fields and view are out of scope. |

### `tools.py`

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_iap_error_message` | `1-6` | `getIapErrorMessage` | **Ported**: the two known messages and the unchanged unknown error. Odoo translates them with `env._`; translation is the caller's. |

### `GoogleGmailController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| route paths `/google_gmail/confirm`, `/google_gmail/iap_confirm` | `20`, `56` | `GMAIL_CONFIRM_PATH`, `GMAIL_IAP_CONFIRM_PATH` | **Ported** as constants; HTTP routing is out of scope. |
| error branch | `28-33` | `GMAIL_OAUTH_ERROR_MESSAGE`, `GMAIL_OAUTH_ERROR_REDIRECT` | **Ported** as the text and redirect; template rendering is out of scope. |
| state decoding | `35-42` | `parseGmailOauthState` | **Ported**: `json.loads` then the three keys; any failure is a Forbidden in Odoo and null here. The port also folds in the later `int(rec_id)`/`consteq` rejections (**Gap** for their exact exception type). |
| `_get_gmail_record` CSRF guard | `70-88` | `isValidGmailCsrfToken` | **Ported** for the guard (empty or unequal token rejected, ASCII `hmac.compare_digest` semantics); the model/record lookup is ORM and out of scope. |
| `_check_email_and_redirect_to_gmail_record` | `90-123` | `checkGmailEmailMatch`, `planGmailTokenStorage` | **Ported** for the applicability condition, the verified/equal email check with the interpolated message, and the write values (`active`, both tokens, expiration). The userinfo HTTP call and ORM write are out of scope; email normalization is caller-supplied (**Gap**). |
| `_get_redirect_url` | `125-139` | `computeGmailRedirectUrl` | **Ported**: record form for an admin on a non-personal server, user preferences otherwise. |

### Core helpers Odoo calls

| Odoo helper | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `odoo.tools.urls.urljoin` | `odoo/tools/urls.py:23-88` | `urlJoin` | **Ported**: same scheme/host rule, base-path rule, leading-slash strip, `/+` normalization, dot-segment rejection (percent-decoded), query/fragment from the extra URL. The docstring examples are tests in `urls.test.ts`. |
| `werkzeug.urls.url_encode` | `odoo/_monkeypatches/werkzeug.py:465-490, 884-912` | `urlEncode`, `quotePlus` | **Ported**: Python `str()` of each value, `None` pairs omitted, `quote_plus` UTF-8 encoding. |
| `json.dumps` for the OAuth state | stdlib | `pythonJsonDumps` | **Ported** for the state shape: default `", "`/`": "` separators, insertion order, `ensure_ascii`. |
| `repr` inside `tools.misc.hmac` | `odoo/tools/misc.py:1797-1824` | `pythonTuple`, `pythonRepr` | **Ported** for strings, ints, booleans, None and tuples. |

## Notes and unknowns

- Only `tests/test_google_gmail.py` exists upstream; it covers `_generate_oauth2_string` and
  is mirrored in `oauth.test.ts`. Every other expected URL, digest or base64 value was
  produced by executing CPython (and the pinned `odoo/tools/urls.py`) at the pinned checkout,
  not guessed.
- The IAP access-token response shape is unknown: `_fetch_gmail_access_token_iap` returns the
  decoded JSON and `_generate_oauth2_string` unpacks it as a pair (`google_gmail_mixin.py:248`).
  The port exposes the request builder and the direct-OAuth response mapping but does not
  claim the IAP mapping.
- `email_normalize` and `get_base_url` are base helpers; the port takes their results as
  inputs instead of re-porting them.
- The `requests` transport, logging, exception classes, ORM reads/writes, cron and the views
  are infrastructure and stay outside the package.