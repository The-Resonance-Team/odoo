# IAP account and service core

## Scope

Odoo 20 `iap` keeps the IAP account, service, service-pack and enrichment
models in `addons/iap/models/` (482 lines in the pinned checkout:
`iap_account.py` 384, `iap_enrich_api.py` 39, `iap_service.py` 21,
`iap_service_pack.py` 23, `res_config_settings.py` 8, `__init__.py` 7). This
slice ports the pure computes, credit/balance helpers, token/description
decisions and pure checks into `packages/addon-iap`: one root entry point,
`packages/addon-iap/index.ts`, with `lib/` private and tests importing only
that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`: `addon-iap`
sits in tier 1 and has no package dependencies (it uses only `node:crypto`
for the SHA-1 token hash).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-iap` and unit-tested; it does not
mean the ORM wiring, HTTP calls, cursors, commits, access rules, views or DML
around it are ported.

## Method mapping

### `iap.account` (`iap_account.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_balance` | `56-60` | `computeBalance` | **Ported**: Python `round` (int when `integer_balance`, else 4 decimals) and float formatting. |
| `_compute_is_balance_below_warning_threshold` | `62-65` | `computeIsBalanceBelowWarningThreshold` | **Ported**. |
| `validate_warning_alerts` | `67-77` | `validateWarningAlerts` | **Ported** as the message decision; the `UserError` raise is the caller's. |
| `web_read` | `79-81` | none | **Out of scope**: HTTP fetch plus `super().web_read`. |
| `action_manage` | `83-89` | none | **Out of scope**: action dict around `get_credits_url` (HTTP). |
| `action_rotate_token` | `91-134` | `checkRotateTokenResponse` | **Ported** for the response checks; the HTTP calls, token write, commit and logging are out of scope. `ROTATE_TOKEN_BUSY_MESSAGE` is the lock message. |
| `write` | `136-158` | `shouldUpdateWarningAlerts`, `computeWarningAlertPayload` | **Ported** for the sync decision and payload; the write and JSON-RPC call are out of scope. |
| `_get_account_information_from_iap` | `160-207` | `computeAccountInformationParams`, `matchAccountsByToken`, `computeServiceInformationValues` | **Ported** for the params, token matching and service/pack write values; the RPC, bus notification, write and unlink are out of scope. |
| `_get_account_info` | `209-215` | `computeAccountInfo` | **Ported**; the unused `account_id` parameter is dropped. |
| `create` | `217-228` | `computeCreatedAccountName`, `computeNeutralizedAccountToken` | **Ported** for the name and neutralized-token decisions; the create is DML. |
| `get` | `230-281` | `computeAccountDomain`, `selectIapAccount` | **Ported** for the domain and account preference; the searches, cursors, unlink, create and token cache update are out of scope. `NO_SERVICE_MESSAGE` is the missing-service message. |
| `get_account_id` | `283-285` | none | **Out of scope**: `get(...).id`. |
| `get_credits_url` | `287-306` | `isCreditsUrlTestMode` | **Ported** for the test short circuit (`TEST_CREDITS_URL`); URL joining and the HTTP call are out of scope. |
| `_hash_iap_token` | `308-314` | `hashIapToken` | **Ported**; returns null for an empty key instead of raising `UserError`. `IAP_TOKEN_INVALID_MESSAGE` is the empty-key message. |
| `action_buy_credits` | `316-323` | none | **Out of scope**: action dict. |
| `action_open_iap_account` | `325-332` | none | **Out of scope**: action dict. |
| `action_view_my_services` | `334-349` | none | **Out of scope**: HTTP call and action dict. |
| `get_config_account_url` | `351-362` | `computeConfigAccountUrl` | **Ported**. |
| `get_credits` | `364-384` | `resolveCredit` | **Ported** for the 0/-1 fallback; the JSON-RPC call is out of scope. |
| `DEFAULT_ENDPOINT` | `22` | `DEFAULT_IAP_ENDPOINT` | **Ported** as the constant; endpoint selection via `iap_tools.iap_get_endpoint` is out of scope. |

### `iap.service` (`iap_service.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields and `_unique_technical_name` | `6-21` | `checkTechnicalNameUnique` | **Ported** as the pure uniqueness check and message; the fields and the SQL `UNIQUE` constraint are the caller's. |

### `iap.service.pack` (`iap_service_pack.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | `20-23` | `computeServicePackDisplayName` | **Ported**. |
| `_unique_iap_service_pack_identifier` | `15-18` | `checkServicePackIdentifierUnique` | **Ported** as the pure uniqueness check and message; the SQL constraint is the caller's. |

### `iap.enrich.api` (`iap_enrich_api.py`)

`_DEFAULT_ENDPOINT` (`:11`), `_contact_iap` (`:13-20`) and `_request_enrich`
(`:22-39`) only assemble RPC parameters and call `iap_jsonrpc`; the behavior
is the HTTP call, so the file is **out of scope** for this slice.

### `res.config.settings` (`res_config_settings.py`)

`iap_action_view_my_services` (`:7-8`) only delegates to
`iap.account.action_view_my_services`; **out of scope**.

## Verified

Evidence: `packages/addon-iap/tests/` imports only `../index` and runs with
`bun test` in the package: 35 tests across 3 files, all passing on the pinned
source. Each test names the Odoo method and line range it covers.

- Balance and warning threshold: integer balances round to an int,
  non-integer balances keep 4 decimals and a float, ties round to even, the
  separating space stays without a unit name and the threshold comparison is
  inclusive.
- Warning alerts: a negative threshold is reported before recipients,
  recipients without email are joined by name with a comma and valid settings
  return null.
- Account values: server information maps balance, threshold, state and
  service lock; an empty name falls back to the service name; a neutralized
  token keeps its base and gains `+disabled`. Odoo case:
  `addons/iap/tests/test_iap.py::test_internal_user_creates_account` (name
  from the service and the `+disabled` suffix).
- Token hashing: the `+` suffix is disregarded and the SHA-1 hex digest
  matches CPython `hashlib.sha1(b'abc')`; an empty key is null.
- Account lookup: the service/company domain, the company-first account
  preference and the missing-service message. Odoo case:
  `addons/iap/tests/test_iap.py::test_get_iap_account` (service lookup by
  technical name and account creation).
- Credits: test mode returns `test_url`, the config URL is null without the
  group and includes the account id when present, and the credit fallback is
  0 without an account and -1 after a request error.
- Server synchronization: warning alerts sync only on
  `warning_threshold`/`warning_user_ids` and not with the disable context,
  the payload keeps emails and falls back to the default language, rotate
  responses are checked for a server error and an empty token, information
  params skip accounts without a service and tokens are matched with
  `compare_digest` semantics.
- Service and pack: the display name rounds the credit like the balance and
  formats the price as a Python float; the technical-name and pack-identifier
  uniqueness checks return the Odoo messages; a received pack maps to
  `{name, credit, price, serviceId, iapServicePackIdentifier}` and missing
  descriptions become empty strings.

## Unknown

- ORM compute/store/`depends` wiring, recompute triggers, record rules and
  field groups; the ported functions decide values only.
- Python float repr: `formatPythonFloat` reproduces CPython's shortest
  round-trip formatting for ordinary values, but where several shortest
  decimal strings round-trip, CPython's dtoa and the JS `toExponential`
  digits can differ in the last digit (for example
  `1.2345678901234567e-7` prints `1.2345678901234566e-07` in CPython). The
  port is not claimed to match those rare values.
- `secrets.compare_digest` on non-ASCII strings: CPython raises `TypeError`;
  the port compares UTF-16 code units and does not model that error.
  Timing-safety is best-effort in JS.
- JSON-RPC response shapes: the presence of `balance`, `warning_threshold`,
  `registered`, `packs`, `description`, `price_description`, `error` and
  `new_account_token` is an input; the server contract is not verified.
- `write` warning alerts with an empty recipient email: Python serializes
  the Char `False` as JSON `false`; the port keeps `false`.
- `_get_account_information_from_iap`'s `information.pop('link_to_service_page',
  None)` mutation and the pack-row cleanup are not ported (DML).
- `get`: the separate cursor, `flush_all`, token cache update and test-mode
  account creation are ORM behaviors, not ported.
- SQL `UNIQUE` semantics for the service technical name and pack identifier
  beyond the pure comparator: collation, case sensitivity and PostgreSQL
  storage.
- `iap.enrich.api`, `res.config.settings`, the `web` client assets,
  controllers, views, data files, security and i18n.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  numbers.
- Checks return Odoo's message or `null` instead of raising `UserError`;
  `hashIapToken` returns `null` for an invalid key.
- `_get_account_info` takes the information object only; the unused
  `account_id` parameter is dropped.
- `write`/`create`/`get` return decisions and values instead of mutating
  recordsets.
- Domains are returned in prefix notation.
- `computeConfigAccountUrl` returns `null` where Odoo returns `False`.
- `computeServiceInformationValues` returns write values (`description`,
  `priceDescription`, `packIds`) instead of `Command.create` tuples.