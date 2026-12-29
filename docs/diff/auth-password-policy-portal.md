# Password policy portal

## Scope

Odoo 20 `auth_password_policy_portal` is a small auto-install bridge between
`auth_password_policy` and `portal`. It adds the configured minimum password
length to the customer portal layout values (`controllers.py`), appends
`auth_password_policy` to the frontend translation module names
(`models/ir_http.py`), and inherits the portal security template to add the
`password_meter` component and a `minlength` attribute
(`views/templates.xml`). This slice adds the pure behavior in
`packages/addon-auth-password-policy-portal`: one root entry point,
`packages/addon-auth-password-policy-portal/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-auth-password-policy-portal` sits in tier 1 because the package imports
no other package. The Odoo manifest depends on `auth_password_policy` and
`portal`; neither is ported in this repo, and the inherited values are caller
inputs.

Out of scope: views, templates, assets, controllers, HTTP, i18n and ORM/DML.
The portal security template and the `password_meter` owl component stay with
the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/auth_password_policy_portal/` unless stated otherwise.
Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-auth-password-policy-portal` and
unit-tested; it does not mean the controller, the ORM or the template is
ported. The addon ships no `tests/` directory, so expected values are
transcribed from the source and the base helpers it calls; no differential run
against a live Odoo is included.

## Method mapping

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CustomerPortalPasswordPolicy._prepare_portal_layout_values` | `controllers.py:7-10` | `preparePortalLayoutValues` | **Ported**: the override adds `password_minimum_length` to the inherited layout values and overwrites an existing key. Evidence: `tests/portal-layout.test.ts` (adds, overwrites, preserves the other values, does not mutate). The `super()` call and the sudo read are the caller's. |
| `ir.config_parameter.get_int` (called at `controllers.py:9`) | `odoo/addons/base/models/ir_config_parameter.py:108-113`, with `_get` `:132-150` and `_convert` `:152-161` | `readPasswordMinimumLength`, `parseOdooConfigInt` | **Ported**: Python `int()` of the stored string, and the default `0` when the parameter is missing, null or invalid. Evidence: `tests/portal-layout.test.ts` for whitespace, signs, underscores, the invalid forms, missing/null values and a custom fallback. The SQL read and the read access check are the caller's. |
| `IrHttp._get_translation_frontend_modules_name` | `models/ir_http.py:8-11`; the base returns `['web']` at `addons/http_routing/models/ir_http.py:309-313` | `getFrontendTranslationModules` | **Ported**: appends `auth_password_policy` to the inherited list, keeping order and duplicates. Evidence: `tests/translation-modules.test.ts` (base list, other modules, empty list, already present, no mutation). The base module list is the caller's. |
| `portal_my_security` template inheritance | `views/templates.xml:1-12` | none | **Gap**: QWeb view. The `password_meter` owl-component props (`{"selector": "input[name=new1]"}`) and the `t-att-minlength` binding to `password_minimum_length` stay with the caller; `PASSWORD_MINIMUM_LENGTH_KEY` names the layout value they read. |
| manifest metadata | `__manifest__.py:1-10` | none | **Out of scope**: installation metadata (`depends`, `auto_install`, `data`). The tier is declared in `.dependency-cruiser.cjs`. |
| translations | `i18n/auth_password_policy_portal.pot` and the `.po` files | none | **Out of scope**: translations stay with the i18n layer. |

## Gaps

- The portal security template is not ported: the `password_meter` component
  and the `minlength` attribute binding are view behavior. Their only pure
  input is the `password_minimum_length` layout value, which is ported.
- The `password_meter` owl component itself lives outside this addon
  (`auth_password_policy_signup/static/src/public/components/password_meter/`)
  and is not ported.
- The portal controller (`CustomerPortal`), HTTP routing, `sudo` and the
  `ir.config_parameter` SQL read are not ported. `preparePortalLayoutValues`
  starts from the inherited values and an already-read minimum length.
- The `ir.http` model registry and the translation hash that consumes the
  module list are not ported.
- No Odoo tests cover this addon, so no Odoo expectation is transcribed; the
  unit tests assert behavior derived from the source.
- Unknown: exact rendering of the portal security page, the browser
  `minlength` enforcement and the password meter behavior.

## Intentional differences

- Odoo mutates the layout values dictionary and returns it; the port returns a
  new object and leaves the input unchanged.
- Python `int()` accepts Unicode decimal digits; the port accepts ASCII digits
  only.
- Python integers are arbitrary precision; the port uses JavaScript numbers, so
  values above `Number.MAX_SAFE_INTEGER` lose precision.