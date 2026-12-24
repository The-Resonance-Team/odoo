# auth_totp_portal

## Scope

Odoo 20 `auth_totp_portal` is a hidden auto-install addon of `portal` and
`auth_totp`: it sends non-internal users to the portal security page, embeds
the TOTP wizard in the portal security QWeb view, and wires the
enable/disable/revoke interactions and the trusted-device confirmation dialog
in the frontend. This slice adds the pure behavior in
`packages/addon-auth-totp-portal`: one root entry point,
`packages/addon-auth-totp-portal/index.ts`, with `lib/` private. Tests import
only that root file. `addon-auth-totp-portal` sits in tier 1 of
`.dependency-cruiser.cjs` because the ported package imports no other addon:
the Odoo dependencies (`portal`, `auth_totp`) are not ported and stay caller
seams.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_totp_portal/`). Line numbers are that checkout's.

"Ported, verified" means the pure decision is in `addon-auth-totp-portal` and a
unit test asserts it; it does not mean the ORM model, QWeb views, assets,
browser interactions, RPC services, dialogs or tours around it are ported.

The addon has no Python behavioral test of its own: `tests/test_tour.py` runs
browser tours only, so the cases below are derived from the source.

## Method mapping

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_totp_invite_url` | `10-14` | `getTotpInviteUrl`, `PORTAL_SECURITY_URL` | **Ported, verified**: a non-internal user gets `/my/security` (`:12`), an internal user keeps the caller's `super()` URL (`:14`). `_is_internal()` is `has_group('base.group_user')` (`odoo/addons/base/models/res_users.py:1276-1278`) and is the boolean input; the recordset and the super chain are the caller's. Evidence: `tests/invite-url.test.ts`. |

### Wizard view fixup (`static/src/interactions/totp_enable.js`)

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `fromField` | `14-66` | `fromField`, `TOTP_WIZARD_FIELDS`, `TOTP_CODE_INPUT` | **Ported, verified** for the qrcode image, the url link with the `text` attribute fallback, the code input attributes with the required 6/6 constraints, the secret copy field and button, the default text with Odoo's `\|\|` falsy handling, and the caller-supplied copy label in place of `_t`. DOM creation is the caller's. Evidence: `tests/wizard-view.test.ts`. |
| `fixupViewBody` | `81-118` | `fixupViewBody` | **Ported, verified** for the field short-circuit without recursion, attribute copying, text and CDATA nodes, dropping of other node types, and propagation of the last qrcode/code found. Nodes are plain objects and DOM creation is the caller's. Evidence: `tests/wizard-view.test.ts`. |

### Enable interaction (`static/src/interactions/totp_enable.js:120-193`)

| Odoo 20 member | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TOTPEnable.selector` | `121` | `TOTP_PORTAL_INTERACTIONS.totpEnable.selector` | **Ported, verified** (`tests/interactions.test.ts`). |
| `TOTPEnable.onClick` | `126-188` | none | **Out of scope**: the browser interaction itself (`waitFor`, dialog service, page reload). Its pure decisions are mapped in the rows below. |
| empty wizard action branch | `133-137` | `shouldReloadAfterEnableWizard` | **Ported, verified** for every falsy action and a non-empty action. |
| wizard read | `139-141` | `planTotpWizardRead` | **Ported, verified** for the request shape; the ORM read and the `[0]` selection are the caller's. |
| view parsing and fixup | `143-149` | `fixupViewBody` | **Ported** for the fixup; `DOMParser` and the `sheet *` selection are the caller's. |
| dialog options | `151-155` | `TOTP_CONFIRMATION_DIALOG_DEFAULTS` | **Ported** for the confirm label and size; the body markup, `onInput`, confirm and cancel callbacks are browser/dialog wiring, out of scope. |
| confirm validation | `156-160` | none | **Out of scope**: `reportValidity` and `classList` are DOM behavior. |
| enable call | `162-170` | `planTotpEnable` | **Ported, verified** for the model, `enable`, the record id and the `context.code`; `handleCheckIdentity` is the portal's and stays outside. |
| error message selection | `171-182` | `totpErrorMessage`, `TOTP_ERROR_FALLBACKS` | **Ported, verified** for all four nested-ternary branches and caller fallbacks. `classList`/`setCustomValidity`/`reportValidity` are out of scope. |
| page reload | `183-184` | none | **Out of scope**: browser navigation. |
| registry registration | `191-193` | `INTERACTION_REGISTRY_CATEGORY`, `TOTP_PORTAL_INTERACTIONS.totpEnable.registryKey` | **Ported, verified** as constants; the OWL registry is the caller's. |

### Disable and revoke interactions

| Odoo 20 member | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TOTPDisable.selector` | `totp_disable.js:8` | `TOTP_PORTAL_INTERACTIONS.totpDisable` | **Ported, verified**. |
| `TOTPDisable.onClick` | `totp_disable.js:13-20` | `planTotpDisable` | **Ported** for the `res.users.action_totp_disable` request with the user id, verified; `handleCheckIdentity` and the reload are out of scope. |
| `RevokeAllTrustedDevices.selector` | `revoke_all_trusted_devices.js:8` | `TOTP_PORTAL_INTERACTIONS.revokeAllTrustedDevices` | **Ported, verified**. |
| `RevokeAllTrustedDevices.onClick` | `revoke_all_trusted_devices.js:13-20` | `planRevokeAllTrustedDevices` | **Ported** for the `res.users.revoke_all_devices` request with the user id, verified; `handleCheckIdentity` and the reload are out of scope. |
| `RevokeTrustedDevice.selector` | `revoke_trusted_device.js:7` | `TOTP_PORTAL_INTERACTIONS.revokeTrustedDevice` | **Ported, verified**. |
| `RevokeTrustedDevice.onClick` | `revoke_trusted_device.js:12-19` | `planRevokeTrustedDevice` | **Ported, verified** for the `auth_totp.device.remove` request and the radix-less `parseInt` of the element id (`'0x10'` is 16, a non-numeric id is NaN); the identity check and reload are out of scope. |

### Confirmation dialog (`static/src/components/totp_confirmation_dialog.js`)

| Odoo 20 member | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TotpConfirmationDialog` | `12-37` | `TOTP_CONFIRMATION_DIALOG_SELECTORS`, `TOTP_CONFIRMATION_DIALOG_DEFAULTS` | **Ported, verified** as constants: the secret span and both responsive clipboard-button selectors (`:20`, `:27`, `:32`), the bottom tooltip (`:15`), the copied msgid (`:22`) and the 800 ms close delay (`:23`). The Owl component, popover, clipboard write and listeners are out of scope; translations stay with the caller. |

### Views, security, assets and tours

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| portal security template | `views/templates.xml` | none | **Gap**: QWeb view, data island and template inheritance are outside this slice. |
| access rule | `security/ir.access.csv` | none | **Gap**: access rules belong to the authorization layer. |
| manifest data and assets | `__manifest__.py` | none | **Gap**: views, security and web assets are registration work. |
| frontend SCSS | `static/src/scss/auth_totp_portal.scss` | none | **Out of scope**: styling. |
| browser tours | `static/tests/totp_portal.js` (`totportal_tour_setup`, `totportal_login_enabled`, `totportal_login_disabled`) | none | **Out of scope**: web tours driven by the browser test runner. |
| tour test | `tests/test_tour.py:13-24` | none | **Gap**: it starts the three tours against `/my/security` and `/`; it asserts no pure behavior to port. |

## Gaps

- The `res.users` inheritance, `_is_internal()` group check, the `super()`
  chain (auth_totp_mail's backend URL when installed) and every ORM access are
  not ported; `getTotpInviteUrl` only takes the resulting boolean and URL.
- The portal QWeb view, the `auth_totp.wizard` data island, the access rule
  and the asset registration are not ported; they need the portal/web layer.
- `handleCheckIdentity` (portal), the `orm`/`dialog` services, the OWL
  registry, the popover, clipboard and DOM APIs, and the page reloads are
  browser services the interactions call; only their selectors, registry keys,
  request plans and message decisions are ported.
- The tours and `tests/test_tour.py` depend on a running browser and a live
  TOTP hook; no pure expectation exists there to port.
- Translations (`_t` msgids for the secret copy label, the copied tooltip, the
  confirm label and the two error fallbacks) are caller-supplied; the ported
  constants keep the English msgids.

## Intentional differences

- `fixupViewBody` returns `{ node, qrcode, code }` instead of Odoo's
  positional `[node, qrcode, code]` array.
- View nodes are plain objects; the caller builds DOM nodes from them.
