# Microsoft account

## Scope

Odoo 20 `microsoft_account` is a small hidden addon: 293 Python lines in the
pinned checkout, `addons/microsoft_account/models/microsoft_service.py` (183),
`controllers/main.py` (58), `models/res_users.py` (22), the manifest (16)
and four `__init__.py` lines (14). It shares Microsoft OAuth credentials and
tokens for Microsoft-backed services. This slice ports its pure decisions
into `packages/addon-microsoft-account`: one root entry point,
`packages/addon-microsoft-account/index.ts`, with `lib/` private and tests
importing only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-microsoft-account` sits in tier 1 and has
no package dependencies.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-microsoft-account` and unit-tested;
it does not mean the ORM wiring, HTTP calls, cursors, access rules, views or
DML around it are ported.

## Method mapping

### `microsoft.service` (`models/microsoft_service.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TIMEOUT` | `15` | `MICROSOFT_REQUEST_TIMEOUT_SECONDS` | **Ported, verified**: the request timeout constant. |
| `DEFAULT_MICROSOFT_AUTH_ENDPOINT` | `17` | `DEFAULT_MICROSOFT_AUTH_ENDPOINT` | **Ported, verified**. |
| `DEFAULT_MICROSOFT_TOKEN_ENDPOINT` | `18` | `DEFAULT_MICROSOFT_TOKEN_ENDPOINT` | **Ported, verified**. |
| `DEFAULT_MICROSOFT_GRAPH_ENDPOINT` | `19` | `DEFAULT_MICROSOFT_GRAPH_ENDPOINT` | **Ported, verified**: also the default `preuri` of `_do_request`. |
| `RESOURCE_NOT_FOUND_STATUSES` | `21` | `RESOURCE_NOT_FOUND_STATUSES` | **Ported, verified**: 204 and 404. |
| `_get_microsoft_client_secret` | `24-36` | `computeMicrosoftClientSecretKey` | **Ported, verified** for the `microsoft_<service>_client_secret` key. The `ir.config_parameter` read and the override hook stay with the caller. |
| `_get_microsoft_client_id` | `43-46` | `computeMicrosoftClientIdKey` | **Ported, verified** for the `microsoft_<service>_client_id` key; the parameter read is out of scope. |
| `_get_calendar_scope` | `48-49` | `CALENDAR_SCOPE` | **Ported, verified**. The method is overridable, so `computeTokenExchangeRequest` accepts a scope override. |
| `_get_auth_endpoint` | `51-53` | `resolveAuthEndpoint` | **Ported, verified** for the configured-or-default decision; the parameter read is out of scope. |
| `_get_token_endpoint` | `55-57` | `resolveTokenEndpoint` | **Ported, verified** for the configured-or-default decision; the parameter read is out of scope. |
| `_refresh_microsoft_token` | `59-83` | `computeRefreshTokenRequest`, `parseRefreshTokenResponse` | **Ported, verified** for the form request and the three `response.get` values. The HTTP call, the endpoint lookup and the tuple return are out of scope. |
| `_get_authorize_uri` | `85-106` | `computeAuthorizeState`, `encodeAuthorizeState`, `computeAuthorizeParams`, `buildAuthorizeUri` | **Ported, verified**: the `d`/`s`/`f`/`u` state, its JSON encoding, the OAuth parameters and the `endpoint?query` join. The database name and UUID are caller-supplied. |
| `_get_microsoft_tokens` | `108-133` | `computeTokenExchangeRequest`, `parseTokenExchangeResponse`, `MICROSOFT_TOKEN_EXCHANGE_ERROR_MESSAGE` | **Ported, verified** for the form request, the access/refresh/ttl mapping and the error message. The HTTP call and the `res.config.settings.get_config_warning` raise are out of scope. |
| `_do_request` | `135-183` | `classifyMicrosoftRequestMethod`, `isAllowedMicrosoftRequestUrl`, `isResourceNotFoundStatus`, `computeMicrosoftResponsePayload`, `parseMicrosoftDateHeader`, `computeAskTime` | **Ported, verified** for the method dispatch, the host assertion, the not-found and empty-body fallbacks, Python truthiness of the parsed body and the Date-header parse. `requests.request`, `raise_for_status`, logging and the HTTPError re-raise are out of scope. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `microsoft_calendar_rtoken`, `microsoft_calendar_token`, `microsoft_calendar_token_validity` | `13-15` | none | **Gap**: ORM fields (Char/Datetime, `copy=False`, `groups="base.group_system"`); storage stays with the caller. |
| `_set_microsoft_auth_tokens` | `17-22` | `computeMicrosoftTokenValidity` | **Ported, verified** for `now + ttl seconds` and the falsy-ttl case. The `write` is out of scope. |

### `MicrosoftAuth` controller (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `oauth2callback` | `14-54` | `decodeAuthState`, `isInvalidAuthCallback`, `buildUrlWithParams`, `computeAuthCallbackRedirect`, `resolveMicrosoftBaseUrl`, `computeMicrosoftRedirectUri` | **Ported, verified** for the state read, the `BadRequest` guard, the query merge with and without duplicate removal, the success/error/`Unknown_error` parameters, the base URL fallback and the callback `redirect_uri`. The route, token exchange, user write, hook call and `request.redirect` are out of scope. |
| `_post_microsoft_auth_success_hook` | `56-59` | none | **Out of scope**: a no-op hook with no pure behavior. |

### Manifest and data

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `depends: ['base_setup']` | `__manifest__.py:10` | none | **Gap**: `base_setup` is not ported in this repo; the pure slice needs no package dependency. |
| `microsoft_redirect_uri` config parameter | `data/microsoft_account_data.xml:4-7` | none | **Gap**: a stored `ir.config_parameter` (`urn:ietf:wg:oauth:2.0:oob`). No code in the pinned source reads it, so there is no pure decision to port. |
| Views, translations, assets | `i18n/`, none | none | **Out of scope**. |

## Gaps

- Storage: the `res.users` token fields and their groups/copy flags, and the
  `microsoft_redirect_uri` configuration record. The caller owns the schema.
- `base_setup`: the settings screen and its dependency are not ported.
- HTTP: `requests` calls, timeout enforcement, `raise_for_status`,
  `HTTPError` handling and logging. The port returns the decisions the
  request code makes, not a transport.
- Controller: routing, `request`, redirects, the session user and the
  token write.
- Odoo has no `addons/microsoft_account/tests` directory in the pinned
  checkout, so there were no Odoo test expectations to port; every case is
  derived from the source.

## Intentional differences

- `encodeAuthorizeState` emits compact JSON; Python's `json.dumps` adds a
  space after `,` and `:`. The state is opaque to Microsoft and decoded
  with `json.loads`/`JSON.parse`, so the meaning is the same.
- `computeMicrosoftTokenValidity` returns `null` where Odoo stores
  `False` in a Datetime field.
- `parseMicrosoftDateHeader` accepts the `GMT`/`UTC` names a Date header
  uses; CPython's `%Z` also accepts the process's local timezone names.
- `_do_request` is split into decisions; the caller assembles the
  `(status, response, ask_time)` tuple and performs the request.
- `isAllowedMicrosoftRequestUrl` returns a boolean; Odoo raises
  `AssertionError` when the host is not the token or Graph host.
- The URL encoding follows `quote_plus` and keeps the source mapping order.
