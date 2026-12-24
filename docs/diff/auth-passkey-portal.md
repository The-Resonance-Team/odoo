# Passkeys portal (auth_passkey_portal)

## Scope

Odoo 20 `auth_passkey_portal` is a small bridge addon: it adds passkey management
to the portal security page through two public interactions. At the pin it has no
Python model, controller or field code: `__init__.py` is empty and the only Python
is `tests/test_passkey_portal.py` (40 lines). The behavior lives in
`static/src/js/passkeys_portal.js` (51 lines),
`static/src/js/passkeys_portal_create.js` (58 lines), the QWeb popups and the
tour tests.

The rewrite lives in `packages/addon-auth-passkey-portal`: one root entry point,
`index.ts`, with `lib/` private. Tests import only the root file. The addon tier
order is declared in `.dependency-cruiser.cjs`: `addon-auth-passkey-portal` has no
ported addon dependencies (neither `auth_passkey` nor `portal` is ported), so it
sits in tier 1, the lowest tier.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_passkey_portal/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-auth-passkey-portal` and
unit-tested; it does not mean the browser interaction, the dialogs, the ORM
calls, the WebAuthn library, the QWeb views or the translations are ported.

## Method mapping

### `PortalPasskey` (`static/src/js/passkeys_portal.js`)

| Odoo 20 method or member | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `static selector` | `9` | `PASSKEY_ENTRY_SELECTOR` | **Ported, verified** by `tests/passkey-portal.test.ts`. |
| `dynamicContent` | `10-17` | `PASSKEY_ENTRY_BINDINGS` | **Ported, verified**: rename then delete, both `t-on-click`. |
| `setup` id parse | `20` | `readPasskeyEntry` (`id`) | **Ported, verified** for a decimal id, a numeric prefix and NaN. |
| `setup` name | `21` | `readPasskeyEntry` (`name`) | **Ported, verified**. The DOM `querySelector` is the caller's. |
| `setup` dropdown | `22` | none | **Gap**: `this.dropDown` is assigned and never read; there is no behavior to port. |
| `onRename` dialog | `25-29, 37` | `passkeyRenameDialog` | **Ported, verified**: title, template, `oldname` value and confirm label. `_t` translation, `renderToMarkup` and the dialog service stay with the caller; cancel is a no-op. |
| `onRename` confirm | `30-36` | `planPasskeyRename` | **Ported, verified**: a non-empty name writes `auth.passkey.key` for the row id with `{name}` and reloads; empty does nothing; whitespace is accepted because Odoo checks length only. The write and reload are the caller's. |
| `onDelete` | `41-48` | `planPasskeyDelete` | **Ported, verified**: `action_delete_passkey` with the row id, behind the identity check, then reload. The call, check and reload are the caller's. |
| registry registration | `51` | none | **Out of scope**: browser interaction registration. |

### `PortalPasskeyCreate` (`static/src/js/passkeys_portal_create.js`)

| Odoo 20 method or member | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `static selector` | `11` | `PASSKEY_CREATE_SELECTOR` | **Ported, verified** by `tests/passkey-create.test.ts`. |
| `dynamicContent` | `12-14` | `PASSKEY_CREATE_BINDINGS` | **Ported, verified**: root click. |
| `startRegistrationFlow` action call | `17-25` | `planPasskeyCreateAction` | **Ported, verified**: `res.users.action_create_passkey` with the user id, behind the identity check. `waitFor`, the ORM and the dialog are the caller's. |
| `startRegistrationFlow` options | `26` | `registrationOptions` | **Ported, verified**: `context.registration`, and null when missing. Odoo would throw on a missing action or context; the port returns null. |
| dialog | `27-30, 37` | `PASSKEY_CREATE_DIALOG` | **Ported, verified**: title, template and confirm label. `_t` and the dialog service stay with the caller. |
| dialog confirm | `31-36` | `planPasskeyCreateStart` | **Ported, verified**: a non-empty name starts registration and creates `auth.passkey.key.create` with `[{name}]`; empty does nothing; whitespace is accepted. |
| `createPasskey` registration | `42-44` | `planPasskeyCreateStart` (`startRegistration`) | **Ported** as a step value: the plan names the server options the caller passes to `startRegistration`. The WebAuthn call and its swallowed `console.error` are the caller's. |
| `createPasskey` create | `45` | `planPasskeyCreateStart` (`create`) | **Ported, verified**: model and values; destructuring the first result is the caller's. |
| `createPasskey` make_key | `46-53` | `planPasskeyMakeKey` | **Ported, verified**: `make_key` with the created id and the registration value behind the identity check, then reload. Odoo does not guard an undefined registration; the port keeps that. |
| `createPasskey` reload | `54` | `planPasskeyMakeKey` (`reload`) | **Ported** as the flag; the caller reloads after success. |
| registry registration | `58` | none | **Out of scope**: browser interaction registration. |

### Views, popups and tests

| Odoo 20 member | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| portal security template (table over `auth_passkey_key_ids` with name/create_date/write_date and the add button) | `views/templates.xml:1-42` | none | **Gap**: QWeb view; the caller renders it. The row values it prints are the `readPasskeyEntry` inputs. |
| create and rename popup forms | `static/src/xml/passkeys_portal_popups.xml:1-14` | `PASSKEY_CREATE_DIALOG`, `passkeyRenameDialog` | **Ported** as the dialog descriptors (template names and labels); the QWeb markup is the caller's. |
| tour count expectations | `static/tests/tours/test_passkey_portal.js:15, 87, 102, 133, 158` | `checkPasskeyCount` | **Ported, verified**: the exact `Amount of Passkeys must be N` message for 0 and 1. The rest of the tours (clicks, edits, the WebAuthn patch) is browser work. |
| `test_passkey_portal_create` | `tests/test_passkey_portal.py:21-25` | `planPasskeyCreateStart`, `planPasskeyMakeKey` | **Ported** for the decisions the tour exercises; the base-URL setup, the key unlink and the tour itself are storage/browser (Gap). |
| `test_passkey_portal_rename` | `tests/test_passkey_portal.py:27-30` | `planPasskeyRename` | **Ported** for the rename decision; the SQL `create_uid` reassignment and the tour are storage/browser (Gap). |
| `test_passkey_portal_delete` | `tests/test_passkey_portal.py:32-35` | `planPasskeyDelete` | **Ported** for the delete decision; the SQL `create_uid` reassignment and the tour are storage/browser (Gap). |
| `test_portal_permissions` | `tests/test_passkey_portal.py:37-40` | none | **Gap**: asserts an `AccessError` when a portal user writes another user's passkey. The access rules live in `auth_passkey`/`portal` security data and the authorization layer, not in a pure helper of this addon. |
| manifest metadata (`depends`, `assets`, `auto_install`) | `__manifest__.py` | none | **Out of scope**: module metadata and asset bundling. |

## Gaps

- Browser interaction classes (`Interaction`, `dynamicContent` dispatch, DOM
  lookups, `waitFor`), the dialog service, ORM calls and `location.reload()`
  are not ported; the package returns plans and descriptors for the caller.
- WebAuthn (`startRegistration`) is a browser library call, not ported. The
  swallowed `console.error` and the possibly-undefined registration are the
  caller's.
- `handleCheckIdentity` (portal password confirmation) is represented as
  `identityCheck: true`; its UI and when it resolves are not ported.
- QWeb views and popups, translations (`i18n/`), assets, tours and the portal
  security page are not ported.
- `test_portal_permissions` (AccessError on another user's passkey) depends on
  `auth_passkey`'s access rules and the authorization layer; no pure helper of
  this addon expresses it.
- `auth_passkey` and `portal` are not ported in this slice; the
  `auth.passkey.key` model, its `create_uid` ownership and the
  `auth_passkey_key_ids` field are storage.
- The unused `.o_passkey_dropdown` lookup has no behavior to port.

## Unknown

- No differential run against Odoo. The addon has no Python behavioral test
  outside the tour-based ones, so expected values come from the JavaScript
  source and the tour assertions.
- `handleCheckIdentity`'s behavior on cancel is not established; the plan
  carries the check and the caller decides when the reload happens.
- The create dialog's confirm does not await `createPasskey` (Odoo calls it
  without `await`), so its errors are unhandled; the caller decides how to run
  the plan.
- The exact `startRegistration` options shape is Odoo's WebAuthn library
  contract, not restated here.

## Evidence

`odoo-old/addons/auth_passkey_portal/static/src/js/passkeys_portal.js`,
`passkeys_portal_create.js`, `static/src/xml/passkeys_portal_popups.xml`,
`static/tests/tours/test_passkey_portal.js`, `tests/test_passkey_portal.py`,
`views/templates.xml`, and `packages/addon-auth-passkey-portal/tests/`.