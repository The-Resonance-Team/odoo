# Password policy signup

## Scope

Odoo 20 `auth_password_policy_signup` is a small auto-installed bridge: it puts
the `auth_password_policy.minlength` system parameter into the signup config,
adds `auth_password_policy` to the frontend translation modules, and renders
the public password meter on the signup form.

This slice adds the pure behavior in
`packages/addon-auth-password-policy-signup`: one root entry point,
`packages/addon-auth-password-policy-signup/index.ts`, with `lib/` private.
Tests import only that root file. The package imports no other addon, so it is
declared in tier 1 of `.dependency-cruiser.cjs`; the addons it conceptually
extends (`auth_password_policy`, `auth_signup`) are not ported yet and are
listed as gaps.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_password_policy_signup/`, plus the
`ir.config_parameter` conversion it calls from `odoo/addons/base`). Line
numbers are that checkout's.

The addon ships no `tests/` directory in Odoo 20, so there are no Odoo test
expectations to port; the tests derive their expectations from the source.

## Method mapping

### Server-side (`controllers.py`, `models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `AddPolicyData.get_auth_signup_config` | `controllers.py:7-10` | `signupConfigWithPasswordPolicy`, `configInt` | **Ported, verified** for the decision: the inherited config is copied and `password_minimum_length` is overridden with the int value of `auth_password_policy.minlength` (default 0). Tests cover the override, a missing parameter, an invalid parameter, a custom default and that the base config is not mutated. The HTTP request and the `ir.config_parameter` recordset are the caller's. |
| `ir.config_parameter.get_int` (called above) | `odoo/addons/base/models/ir_config_parameter.py:108-113`; `_get` `131-151`; `_convert` `153-162` | `configInt` | **Ported, verified** for the conversion decision: surrounding whitespace and a sign are accepted, empty/float-like/junk values fall back to the default, a missing or undefined value falls back, and `-0` is normalized to `0`. The storage read, access check and cache are out of scope; Python `int()` edge cases that are not reproduced are under Gaps. |
| `IrHttp._get_translation_frontend_modules_name` | `models/ir_http.py:9-11` | `frontendTranslationModules` | **Ported, verified**: `auth_password_policy` is appended to the inherited list (http_routing's base is `['web']`), order is preserved, there is no dedupe, and the base list is not mutated. The `ir.http` recordset and the module search in `get_translation_frontend_modules` are the caller's. |
| `AddPolicyData` controller and route inheritance | `controllers.py:6-10` | none | **Out of scope**: HTTP controller; its pure decision is the config merge above. |
| `IrHttp` model inheritance | `models/ir_http.py:5-11` | none | **Out of scope**: ORM model wiring; its pure decision is the module list above. |
| `signup_templates.xml` view | `views/signup_templates.xml` | none | **Out of scope**: QWeb view. Its `t-att-minlength="password_minimum_length"` attribute is exactly the value `passwordMeterState` parses back. |
| asset bundle | `__manifest__.py` | none | **Out of scope**: asset registration. |

### Public password meter (`static/src/public/components/password_meter/`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PasswordMeter.setup` | `password_meter.js:14-27` | `passwordMeterSetup`, `passwordMeterState`, `passwordFromInput`, `requiredPolicy` | **Ported, verified** for the decision: the element value becomes the password (`|| ""`), `Number(getAttribute("minlength"))` becomes the minlength, `!isNaN` becomes `hasMinlength`, and `new ConcretePolicy({ minlength })` becomes `{ minlength: minlength || 0, minwords: 0, minclasses: 0 }`. Tests cover numeric, empty, null, undefined and junk attributes, and the policy defaults for a number, 0, NaN and undefined. The DOM lookup, OWL proxy and event listener are the caller's. |
| `PasswordMeter` template `t-if` | `password_meter.xml:4-7` | `meterVisible` | **Ported, verified**: the meter renders only with a non-empty password and a known minlength, returned as a boolean. |
| `Meter` component | `auth_password_policy/static/src/password_meter.js` | none | **Gap**: `computeScore`, the strength ranges (`Weak`/`Medium`/`Strong`), the title and the `<meter>` element belong to `auth_password_policy`, which is not ported. |
| `ConcretePolicy`, `recommendations`, `computeScore` | `auth_password_policy/static/src/password_policy.js` | none; only the constructed policy config is `requiredPolicy` | **Gap**: the scoring implementation and the recommended policies belong to `auth_password_policy`, which is not ported. |

## Gaps

- `auth_password_policy` is not ported in this repo: `Meter`, `ConcretePolicy`,
  `recommendations`, `computeScore`, the strength labels and the title have no
  rewrite entry point. The required policy is ported as plain data
  (`requiredPolicy`), so scoring can be added once that addon lands.
- `auth_signup` is not ported: the base `AuthSignupHome.get_auth_signup_config`
  keys and the signup template stay with the caller. `signupConfigWithPasswordPolicy`
  takes the inherited config as a plain object.
- `ir.config_parameter` storage, the sudo read and its cache are not ported;
  `configInt` takes the stored value as a string.
- Python `int()` also accepts underscores between digits (`1_000`) and
  non-ASCII decimal digits. `configInt` accepts only ASCII digits with an
  optional sign and surrounding whitespace, so such a parameter reads as the
  default 0.
- DOM and OWL behavior (selector lookup, proxy state, event listener,
  `public_components` registration) stays with the caller; the pure state is
  `passwordMeterState`.
- No Odoo tests exist for this addon, so no Odoo test expectations were ported.
