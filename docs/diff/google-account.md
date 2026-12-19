# Google account

## Scope

Odoo 20 `google_account` is a small hidden-tools addon: `models/google_service.py`
(162 lines) defines the abstract `google.service` model and its OAuth helpers, and
`controllers/main.py` (62 lines) handles the `/google_account/authentication`
callback. There are no views, data files, security rules or tests in the addon.

The rewrite adds `packages/addon-google-account`: one root entry point,
`packages/addon-google-account/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-google-account` sits in tier 1 next to `addon-iap`, another credential
helper with no addon dependency. The Odoo manifest depends on `base_setup`;
the port needs no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/google_account/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-google-account` and unit-tested;
it does not mean the network call, ORM wiring, config-parameter storage, token
storage, HTTP redirect or view around it is ported.

The URL helpers reproduce the Werkzeug compatibility layer Odoo installs in
`odoo/_monkeypatches/werkzeug.py`, because Odoo's own `url_encode`,
`url_decode`, `url_parse` and `URL` class are what `google_account` calls.
Expected test values were produced by running that layer at the pinned source,
not guessed.

## Method mapping

### `google.service` (`models/google_service.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TIMEOUT` | `15` (re-exported by `__init__.py:8`) | `GOOGLE_REQUEST_TIMEOUT` | **Ported**: value 20. |
| endpoint constants | `17-19` | `GOOGLE_AUTH_ENDPOINT`, `GOOGLE_TOKEN_ENDPOINT`, `GOOGLE_API_BASE_URL` | **Ported**: exact URLs. |
| `_get_client_secret` | `22-34` | `getClientSecret`, `googleConfigKey` | **Ported** for the parameter key `google_<service>_client_secret` and the read. The `ir.config_parameter` recordset is replaced by a caller-supplied lookup; the secret is never logged. |
| `_get_client_id` | `41-44` | `getClientId`, `googleConfigKey` | **Ported** for `google_<service>_client_id` and the read; the lookup is caller-supplied. |
| `_get_authorize_uri` | `46-69` | `buildAuthorizeUri` | **Ported**: parameter order, the falsy checks for `state`/`approval_prompt`/`access_type`, and `url_encode` quoting. The client id comes from the caller. Tested against the exact encoded URI produced by Odoo's `url_encode`. |
| `_get_google_tokens` | `71-92` | `parseTokenResponse`, `TOKEN_GENERATION_ERROR_MESSAGE` | **Gap** for the HTTP exchange and the config-warning raise; the response mapping (`access_token`, `refresh_token`, `expires_in`, absent → null) and the English error text are ported. |
| `_refresh_google_token` | `94-105` | `parseRefreshTokenResponse` | **Gap** for the HTTP exchange; the response mapping (`access_token`, `expires_in`) is ported. |
| `_do_request` host assertion | `121-123` | `isAllowedGoogleRequestUrl`, `ALLOWED_GOOGLE_REQUEST_HOSTS` | **Ported**: the host of `preuri + uri` must be `accounts.google.com` or `www.googleapis.com`. The caller asserts on the result. |
| `_do_request` secret masking | `125-131` | `redactParamsForLog` | **Ported**: string parameters are JSON-decoded first, a falsy document becomes `{}`, and a present secret becomes its first four characters plus twelve `x`. |
| `_do_request` method branch | `137-142` | `classifyRequestMethod`, `unsupportedMethodMessage` | **Ported**: GET/DELETE use the query string, POST/PATCH/PUT a form body, anything else is unsupported. The caller raises the exception with the ported message. |
| `_do_request` response handling | `143-149` | `interpretGoogleResponse` | **Ported**: a 204 status means no response (`false`), otherwise the parsed JSON body is kept. `raise_for_status` and `res.json()` are the caller's. |
| `_do_request` HTTP error branch | `155-161` | `interpretGoogleHttpError` | **Ported** for the decision: 204 and 404 become an empty response, any other status is logged and re-raised by the caller. |
| `_do_request` Date header | `151-154` | `parseGoogleResponseDate` | **Ported**: parse `%a, %d %b %Y %H:%M:%S %Z` and keep the request start time on failure. Python's case-insensitive names, weekday-independence and range checks are mirrored; GMT/UTC are the zone names the pinned Linux checkout knows, so PST/CEST and numeric offsets fall back. |

### `GoogleAuth` controller (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| route decorator | `14` | `OAUTH_CALLBACK_PATH` | **Ported** as the path constant; HTTP routing is out of scope. |
| `oauth2callback` state decoding | `17-19` | `parseOauthState` | **Ported**: default `{}`, `s` is the service, `f` the return URL; a non-object JSON state raises as `state.get` would in Python. |
| `oauth2callback` BadRequest guard | `20-21` | `isOauthCallbackRejected` | **Ported**: rejected when the service is missing, or when a code arrives without a return URL. |
| `_build_url_w_params` | `23-39` | `buildUrlWithParams` (with `splitUrl`, `unparseUrl`, `urlEncode`, `urlDecodeQuery`, `getUrlHost`) | **Ported**: both docstring examples are tests. Removal of duplicates keeps the first value and the key position; keeping duplicates extends the MultiDict value list like `MultiDict.update`. Repeated-key grouping, empty keys/values, '+' decoding, fragments and absolute URLs are covered, with expected strings produced by Odoo's layer. |
| redirect_uri computation | `42-46` | `buildOauthRedirectUri` | **Ported**: `url_root` stripped of surrounding slashes, falling back to the user base URL, plus the callback path. |
| token exchange and settings write | `43-53` | `planTokenStorage` | **Gap** for the HTTP exchange and the `_set_google_auth_tokens` write (that method lives in `google_calendar`, not this addon). **Ported** for the field check: `res_users_settings_id` present means store, otherwise the caller raises `No callback field for service <...>`. |
| success redirect | `54` | `buildOauthSuccessUrl` | **Ported**: the return URL gains `auth_success=True`. |
| error redirect | `55-56` | `buildOauthErrorUrl` | **Ported**: the return URL gains or replaces `error` with Google's error code. |
| unknown branch | `57-58` | `buildOauthUnknownErrorUrl` | **Ported**: the return URL gains `error=Unknown_error`. |
| `_post_google_auth_success_hook` | `60-62` | none | **Out of scope**: an empty extension hook for other modules; no behavior to port. |

## Notes and unknowns

- The addon has no Odoo test suite, so every expected value is transcribed from
  the source or produced by executing Odoo's own URL compatibility layer at the
  pinned commit.
- The `requests` transport, logging, JSON decoding, exception classes and
  `request.redirect` are infrastructure and stay outside the package.
- `res.users.settings._set_google_auth_tokens` belongs to `google_calendar`;
  this ledger does not claim it. Token ttl arithmetic there is unported.
