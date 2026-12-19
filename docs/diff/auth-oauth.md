# Auth OAuth

## Scope

Odoo 20 `auth_oauth` lets users sign in through OAuth2 providers: it stores
provider configuration, builds the provider authorization link and callback
state, validates the access token against the provider's userinfo (and optional
data) endpoints, normalizes the userinfo subject, signs an existing user in or
falls back to signup, and exposes the stored OAuth access token for session
authentication. It depends on `base`, `web`, `base_setup` and `auth_signup`.

The rewrite adds `packages/addon-auth-oauth`: one root entry point,
`packages/addon-auth-oauth/index.ts`, with `lib/` private. Tests import only
that root file. `.dependency-cruiser.cjs` declares `addon-auth-oauth` in tier 4,
above `addon-auth-signup` (tier 3), matching the Odoo manifest's `auth_signup`
dependency even though the ported pure code imports no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_oauth/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-auth-oauth` and unit-tested; it does
not mean the ORM wiring, views, data, controllers, HTTP or DML around it are
ported. HTTP requests, ORM reads and writes, session handling and rendering are
out of scope or caller-supplied.

## Method mapping

### `auth.oauth.provider` (`models/auth_oauth.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order`, fields and defaults | `6-23` | `OAUTH_PROVIDER_DEFAULTS`, `OAUTH_PROVIDER_REQUIRED_FIELDS`, `missingProviderFields`, `normalizeProviderConfig`, `providerOrderKey` | **Ported** for the decisions: `_order = 'sequence, name'` becomes an order key (SQL collation is the caller's), the required fields are name, auth endpoint, validation endpoint and body, and the declared defaults are scope `openid profile email`, icon `login`, css class `oi oi-fw text-primary`, sequence 10. Storage, views and access rules are out of scope. |

### `ir.config_parameter` (`models/ir_config_parameter.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `init` | `10-17` | `planProviderClientIdInit` | **Ported** for the decision: on a forced init the Odoo.com provider gets the database UUID as client id; no provider means no write. `env.ref`, `get_str` and the write are the caller's. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_uri` | `10-12` | `oauthSigninUri` | **Ported**: `web.base.url` plus `/auth_oauth/signin`. |
| Google settings fields | `14-16` | none | **Out of scope**: storage and views. |
| `get_values` | `18-27` | `oauthGoogleSettingsValues` | **Ported** for the mapping: no Google provider contributes nothing; otherwise enabled, client id and the signin URI. `super` and `env.ref` are the caller's. |
| `set_values` | `29-36` | `planOAuthGoogleSettingsWrite` | **Ported** for the write payload (`enabled`, `client_id`) or nothing without the provider. The write is the caller's. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| OAuth fields and unique constraint | `22-30` | none | **Out of scope**: storage; the constraint is schema. |
| `_compute_has_oauth_access_token` | `32-39` | `computeHasOAuthAccessToken` | **Ported**: without superuser mode or the ERP manager group only the current user record is visible, and a visible record is true only with a token. |
| `remove_oauth_access_token` | `41-45` | `canRemoveOAuthAccessToken`, `REMOVE_OAUTH_ACCESS_TOKEN_ERROR` | **Ported** for the guard (ERP manager or self) and the exact English message. The write is the caller's. |
| `_auth_oauth_rpc` | `47-60` | `planOAuthRpcRequest`, `parseWwwAuthenticate`, `interpretOAuthRpcResponse`, `AUTHORIZATION_HEADER_PARAM` | **Ported** for the request shape (bearer header or `access_token` query), the WWW-Authenticate challenge parsing and the response decision: JSON as-is on success, a bearer challenge's parameters when it carries an error, else `invalid_request`. The GET, timeout and body reading are the caller's. |
| `_auth_oauth_validate` | `62-87` | `userInfoError`, `mergeUserInfo`, `normalizeUserInfo` | **Ported**: an error is raised by the caller, data-endpoint fields override userinfo, every subject candidate (`sub`, `id`, `user_id`) is popped and the first truthy one becomes `user_id`; no subject is an AccessDenied. The provider browse and RPCs are the caller's. |
| `_generate_signup_values` | `89-106` | `generateSignupValues` | **Ported**: email or `provider_<id>_user_<uid>`, name or that email, provider/uid/access token stored, active, plus `signup_tz` when set. |
| `_auth_oauth_signin` | `108-137` | `planOAuthSignin` | **Ported** for the plan: an existing user gets the token written; otherwise no-user-creation returns nothing, and the state token plus signup values feed signup. The search, uniqueness assertion, write and signup call are the caller's. |
| `auth_oauth` | `139-154` | `accessTokenFromParams`, `resolveAuthOAuthResult` | **Ported**: the token comes from the params, and a falsy login is AccessDenied, else the `(dbname, login, access_token)` credentials. Validation and signin are composed by the caller. |
| `_check_credentials` | `156-171` | `checkOAuthTokenCredential` | **Ported** for the OAuth branch after the base check fails: an `oauth_token` credential with a token, passwords allowed (interactive or not RPC-API-keys-only), an active user and the stored token matching. The base check, search and raise are the caller's. |
| `_get_session_token_fields` | `173-174` | `sessionTokenFields` | **Ported**: the parent fields plus `oauth_access_token`. |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `OAuthLogin.list_providers` | `30-47` | `enabledProviders`, `buildProviderAuthLink` | **Ported** for the enabled filter and the link construction: callback `<url_root>auth_oauth/signin`, `response_type=token`, client id, redirect uri, scope and serialized state in that order. `search_read` and the QWeb context are out of scope. |
| `OAuthLogin.get_state` | `49-61` | `normalizeOAuthRedirect`, `buildOAuthState`, `serializeOAuthState` | **Ported**: redirect or `web`, prefixed with the request root unless it starts with `//`, `http://` or `https://`; state keys `d`, `p`, quoted `r` and optional `t`; Python `json.dumps` formatting. Request and session access are the caller's. |
| `OAuthLogin.web_login` | `63-87` | `loginRedirectTarget`, `oauthLoginErrorMessage` | **Ported** for the already-logged-in redirect decision and the three `oauth_error` messages. `ensure_db` and the QWeb response are out of scope. |
| `OAuthLogin.get_auth_signup_qcontext` | `89-92` | none | **Out of scope**: the provider list is covered above; the signup context and rendering are `auth_signup`/web. |
| `OAuthController.signin` | `97-158` | `parseOAuthState`, `cleanOAuthContext`, `resolveSignupTimezone`, `resolveSigninRedirect`, `signinErrorUrl`, `buildOAuthCredential`, `adjustLoginRedirect` | **Ported** for the decisions: state parsing, `default_` context keys dropped, browser timezone forwarded when valid and known, post-login URL (redirect, action, menu, `/odoo`), the three error fallbacks and the final `/web` to `/` adjustment for non-internal users. `db_filter`, `ensure_db`, commit, `authenticate`, `_get_login_redirect_url` and the redirect responses are out of scope. |
| `OAuthController.oea` | `160-189` | `resolveOeaDatabase`, `buildOeaState` | **Ported**: the `db` parameter or request database (none is a BadRequest by the caller) and the state with the provider id and `no_user_creation`. `Registry`, `env.ref` and the redirect are out of scope. |

### Data, views and assets

| Odoo 20 file | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `data/auth_oauth_data.xml` | none | **Out of scope**: provider records. Their field defaults are covered by `OAUTH_PROVIDER_DEFAULTS` and their initialization by `planProviderClientIdInit`. |
| `data/neutralize.sql` | none | **Out of scope**: SQL. |
| `views/`, `static/`, `security/`, `i18n/` | none | **Out of scope**: QWeb templates, assets, access rules and translations. Only the English source strings are kept as constants. |

## Intentional differences

- Odoo recordsets and ORM writes become plain values and plans. The caller
  performs the searches, writes, signup and authenticate calls in Odoo's order.
- `parseOAuthState` validates the types of the state keys; Odoo indexes the
  decoded dict directly and fails later, which the controller reports in the
  same generic error bucket.
- `planOAuthSignin` returns `missing-access-token` or `invalid-state` where
  Odoo raises `KeyError`/`JSONDecodeError`; both end in the generic OAuth error.
- An unset Char field is `null` instead of Python `False` in the settings
  mapping (`client_id`).
- `resolveSignupTimezone` validates with `Intl.DateTimeFormat` instead of
  `ZoneInfo`; both keep the name as given rather than canonicalizing aliases.
- Translated messages are English source strings or message codes, not
  translated user text.
- `parseWwwAuthenticate` covers the challenge forms OAuth providers send; the
  exact werkzeug handling of multiple challenges and token68 payloads is a gap.

## Known gaps

- The HTTP transport (`requests.get`, timeout), response body reading and
  JSON decoding.
- The ORM layer: provider/user searches, uniqueness assertion, writes,
  `env.ref`, `ir.config_parameter` reads, commits and the registry.
- Session handling: `db_filter`, `ensure_db`, `authenticate`,
  `_get_login_redirect_url`, cookies and redirect responses.
- QWeb login templates, the provider management views, assets, access rules,
  data records and translations.
- The SQL collation of `auth.oauth.provider` ordering.
- Odoo's `tests/test_auth_oauth.py` is an `HttpCase` with ORM mocks; it has no
  pure unit case to transcribe. Its browser-timezone branch and the
  "no cache invalidation" assertion are covered only in that integration test.

## Verification

- `bun check` in `packages/addon-auth-oauth`: no type errors (21 files).
- `bun test` in `packages/addon-auth-oauth`: 95 tests across 10 files, all
  passing.
- Expected values come from the Odoo source; URL encoding and state JSON
  vectors were generated by running the same pipeline in Python
  (`urllib.parse.quote_plus`/`urlencode` and `json.dumps`), which is what
  werkzeug and Odoo delegate to.