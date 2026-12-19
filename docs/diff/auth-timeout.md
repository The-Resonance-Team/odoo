# Auth timeout

## Scope

Odoo 20 `auth_timeout` asks for authentication after user inactivity: it adds
session and inactivity timeouts on `res.groups`, computes a user's effective
timeouts from all implied groups, decides when a session must re-authenticate or
log out, tracks inactivity from websocket presence, exposes the timeout to the
web client and caps trusted TOTP devices.

The rewrite adds `packages/addon-auth-timeout`: one root entry point,
`packages/addon-auth-timeout/index.ts`, with `lib/` private. Tests import only
that root file. The package imports no other package, so it sits in tier 1 of
`.dependency-cruiser.cjs`; the `auth_totp`, `auth_totp_mail`, `auth_passkey` and
`bus` dependencies are not ported addons and are only reached through inputs the
caller supplies.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_timeout/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-auth-timeout` and unit-tested; it does
not mean the ORM fields, views, assets, controllers, session store or websocket
transport around it are ported. Times are epoch seconds as in Python's
`time.time()`; integers stay numbers (Odoo integer fields are minutes and the
computed timeouts are seconds).

## Method mapping

### `res.groups` (`models/res_groups.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `lock_timeout`, `lock_timeout_mfa`, `lock_timeout_inactivity`, `lock_timeout_inactivity_mfa` fields | `36-54` | none | **Out of scope**: storage. Their values are inputs of `computeLockTimeouts`. |
| UI fields (`has_lock_timeout`, `*_delay_unit`, `*_delay_in_unit`, `*_2fa_selection`) | `56-88` | none | **Out of scope**: storage; the compute and inverse decisions are ported below. |
| `CACHE_INVALIDATE_FIELDS` | `3` | `CACHE_INVALIDATE_FIELDS` | **Ported**: the four timeout field names. |
| `human_readable_delay` | `6-14` | `humanReadableDelay` | **Ported**: falsy stays minutes, then days when divisible by 1440, hours by 60, else minutes. No Odoo test; derived from the source. |
| `human_readable_delay_to_minutes` | `17-23` | `humanReadableDelayToMinutes` | **Ported**: days × 1440, hours × 60, anything else unchanged. No Odoo test; derived from the source. |
| `DELAY_UNITS` | `26-30` | `DELAY_UNITS` | **Ported**: Odoo's labels equal its values, so the constant is the three values. |
| `_compute_has_lock_timeout` | `90-93` | `computeHasTimeout` | **Ported**: truthiness of the minutes. No Odoo test; derived from the source. |
| `_compute_lock_timeout_delay_unit` | `95-101` | `humanReadableDelay` | **Ported**: the compute is exactly the readable-delay split. |
| `_compute_lock_timeout_2fa_selection` | `103-106` | `compute2faSelection` | **Ported**: `with_2fa` when MFA is required. |
| `_inverse_lock_timeout_2fa_selection` | `108-110` | `inverse2faSelection` | **Ported**: only `with_2fa` enables MFA. |
| `_compute_lock_timeout_inactivity_bool` | `112-115` | `computeHasTimeout` | **Ported**: same truthiness decision as `_compute_has_lock_timeout`. |
| `_compute_lock_timeout_inactivity_delay_unit` | `117-123` | `humanReadableDelay` | **Ported**. |
| `_compute_lock_timeout_inactivity_2fa_selection` | `125-130` | `compute2faSelection` | **Ported**. |
| `_inverse_lock_timeout_inactivity_2fa_selection` | `132-134` | `inverse2faSelection` | **Ported**. |
| `_onchange_has_lock_timeout` | `136-144` | `onchangeHasLockTimeout` | **Ported**: enabling defaults to 1440 minutes with MFA, disabling assigns `False` (0) and false. No Odoo test; derived from the source. |
| `_onchange_lock_timeout_delay_unit` | `146-152` | `humanReadableDelayToMinutes` | **Ported**: the onchange only writes the converted value. |
| `_onchange_has_lock_timeout_inactivity` | `154-162` | `onchangeHasLockTimeoutInactivity` | **Ported**: enabling defaults to 15 minutes without MFA, disabling clears both. |
| `_onchange_lock_timeout_inactivity_delay_unit` | `164-170` | `humanReadableDelayToMinutes` | **Ported**. |
| `create` | `172-177` | `touchesLockTimeoutCache` | **Ported** for the cache decision: a timeout field present in any values dictionary invalidates the cache, even with a falsy value. The create and the cache invalidation are out of scope. |
| `write` | `179-183` | `touchesLockTimeoutCache` | **Ported** for the cache decision. The write is out of scope. |
| `unlink` | `185-189` | `hasLockTimeoutValues` | **Ported** for the cache decision: any truthy timeout value on a deleted group. The unlink is out of scope. |
| `_get_lock_timeouts` | `191-235` | `computeLockTimeouts` | **Ported**: per timeout type, the shortest MFA and shortest non-MFA minutes among groups with a truthy value; the non-MFA entry is kept only when strictly shorter than the MFA one; entries are seconds sorted shortest first. `@api.ormcache` and `with_context({})` are out of scope. Odoo case: `tests/test_auth_timeout.py` `test_user_lock_timeouts`, transcribed step by step. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_lock_timeouts` | `7-19` | none | **Out of scope**: `ensure_one` and browsing the user's group ids. The computation it delegates to is `computeLockTimeouts`. |
| `_get_lock_timeout_inactivity` | `21-34` | `getLockTimeoutInactivity` | **Ported**: the first (shortest) inactivity timeout, or null. |

### `auth_totp.device` (`models/auth_totp_device.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_trusted_device_age` | `7-14` | `trustedDeviceAge` | **Ported**: the super age (config parameter, in seconds) is capped by every MFA `lock_timeout`. Odoo case: `test_remember_device` checks the resulting cookie and device expiration, which needs the HTTP stack; the arithmetic is tested directly. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_must_check_identity` | `11-62` | `mustCheckIdentity` | **Ported**: super requirements win when non-empty; for `lock_timeout` against `create_time` (default 0) and `lock_timeout_inactivity` against `identity-check-next`, entries are walked longest first and the first exceeded one decides the result, its MFA flag, the optional `first_fa_method` (only when the stored 1FA timestamp is newer than the threshold) and the reason. The inactivity loop can overwrite a logout decision, exactly like the source's unbroken outer loop. Odoo cases: `TestAuthTimeoutHttp` `test_check_identity_exception`, `test_multiple_lock_timeouts_mfa`, `test_multiple_inactivity_timeouts_mfa`; the overwrite is pinned from the source. |
| `_check_identity` | `64-69` | `identityCheckClearsNextCheck` | **Ported** for the decision: a null result clears `identity-check-next`. Credential verification is out of scope (the base implementation is the caller's). |
| `_set_session_inactivity` | `71-107` | `planSessionInactivity` | **Ported**: milliseconds to seconds; inactive when forced or the period reached the shortest timeout; `identity-check-next = now + timeout - period` is kept only when earlier than the stored marker; when active again, a marker in the future is cleared; a falsy timeout is never inactive. The session write and `session_store().save` are the caller's. |
| `_session_info_common_auth_timeout` | `109-125` | `addInactivityTimeoutToSessionInfo` | **Ported**: a non-public user with a timeout gets `lock_timeout_inactivity`, and `bus_info` must be fetched when it has no `last_id`. The bus-info fetch is reported as `needsBusSessionInfo`, for the caller. |
| `session_info` | `127-138` | none | **Out of scope**: controller glue calling the ported helper. |
| `get_frontend_session_info` | `140-152` | none | **Out of scope**: controller glue calling the ported helper. |

### `ir.websocket` (`models/ir_websocket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_update_mail_presence` | `11-25` | `planSessionInactivity` | **Out of scope** as a method: the request/wsrequest plumbing and the super presence update. The decision it applies is ported. |
| `_on_websocket_closed` | `27-44` | `planSessionInactivity` | **Out of scope** as a method: the session store lookup, the `is_new` mitigation and the user guard. Once the session is loaded, the forced inactivity is the ported plan. |

### Views, assets and Odoo tests

| Odoo 20 file | Status and evidence |
| --- | --- |
| `views/res_groups_views.xml` | **Out of scope**: view. |
| `static/src/services/check_identity/check_identity.js` | **Out of scope**: browser service and timers. |
| `static/tests/check_identity.test.js`, `static/tests/tours/auth_timeout_tour.js` | **Out of scope**: browser tests and tours. |
| `tests/test_auth_timeout.py` `test_user_lock_timeouts` | **Ported**: transcribed into the `_get_lock_timeouts` test. |
| `tests/test_auth_timeout.py` `test_user_auth_methods` | **Out of scope**: `auth_totp`/`auth_passkey` authentication methods. |
| `tests/test_auth_timeout.py` `TestAuthTimeoutHttp` | **Out of scope** for the HTTP flow (controllers, TOTP/passkey mocks, session store); the timeout decisions it exercises are ported and tested directly. |

## Gaps

- No `auth_totp`, `auth_totp_mail`, `auth_passkey` or `bus` addon exists in the rewrite, so the package carries no addon dependency and the tier-1 placement only says it imports nothing.
- `@api.ormcache` and its invalidation are not modeled; only the pure cache-invalidation predicates are ported.
- Session-store persistence, the websocket transport and the browser timeout service are not ported.
- The JS client tests and the Python HTTP tests have no port; the pure decisions are covered by unit tests instead.

## Evidence

Tests live in `packages/addon-auth-timeout/tests/`:
`delay.test.ts`, `res-groups.test.ts` (the full Odoo `test_user_lock_timeouts`
sequence), `ir-http.test.ts`, `session-inactivity.test.ts` and
`timeouts.test.ts`. Run `bun check` and `bun test` from
`packages/addon-auth-timeout`.