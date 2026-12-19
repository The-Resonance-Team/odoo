# Auth password policy

## Scope

Odoo 20 `auth_password_policy` configures and checks a minimum password
length and adds a password-strength meter to backend and frontend password
fields. It depends on `base_setup` and `web`.

The rewrite adds `packages/addon-auth-password-policy`: one root entry point,
`packages/addon-auth-password-policy/index.ts`, with `lib/` private. Tests
import only that root file. `.dependency-cruiser.cjs` declares
`addon-auth-password-policy` in tier 1 next to `addon-base`: the addon extends
base models and its Odoo dependencies (`base_setup`, `web`) are base-level,
and the ported pure code imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/auth_password_policy/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-auth-password-policy` and
unit-tested; it does not mean the ORM wiring, views, assets, CSS or
translations around it are ported. The addon has no test suite of its own, so
every expected value in the tests is derived by hand from the source. The
`base` test fixtures only lower the parameter to 4 before creating demo users
(`odoo/addons/base/tests/common.py:216` and similar), which is not a test of
this addon.

## Method mapping

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_password_policy` | `9-14` | `getPasswordPolicy` | **Ported**: returns `{minlength}`. The sudo `ir.config_parameter` read and `get_int` (0 when unset) are the caller's. |
| `_set_password` | `16-19` | `checkPasswordPolicy` | **Ported** for the check on the mapped passwords; the recordset and the super write are the caller's. |
| `_check_password_policy` | `21-33` | `collectPasswordPolicyFailures`, `checkPasswordPolicy`, `PasswordPolicyError` | **Ported**: empty passwords are skipped, each password shorter than the minimum is reported with the exact message, and failures are joined with `'\n\n '`. Odoo raises `UserError`; the port throws `PasswordPolicyError` carrying the failures. Verified for empty, exact-minimum, short and multiple passwords. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `minlength` field | `7-9` | `MINIMUM_PASSWORD_LENGTH_PARAMETER` | **Out of scope** for the field, view and parameter write. The parameter key is exported, and its installed default is ported below. |
| `_on_change_mins` | `11-15` | `normalizeMinimumLength` | **Ported**: `max(0, value or 0)`; NaN is falsy in JavaScript, so it is 0 too. Verified for negative, missing, null, NaN and natural values. |

### Defaults (`data/defaults.xml`)

| Odoo 20 record | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `minlength` config parameter | `2-7` | `DEFAULT_MINIMUM_PASSWORD_LENGTH` | **Ported** as the value 8. The `noupdate="1" forcecreate="True"` record and its write to `ir.config_parameter` are storage, out of scope. |

### Password policy and scoring (`static/src/password_policy.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Policy` | `3-9` | `PasswordPolicyLimits` | **Out of scope** as an abstract class: `Policy.score` has an empty body. The port shapes a policy as plain limits. |
| `ConcretePolicy` constructor | `11-23` | `normalizePolicyLimits` | **Ported**: each limit is `value || 0`, so undefined, null, 0 and NaN disable a rule while a negative value is kept. Verified. |
| `ConcretePolicy.toString` | `24-36` | `describePolicy` | **Ported**: only limits above 1 are described, in length, words, classes order, joined `", "`. Verified, including the silent 0 and 1. |
| `ConcretePolicy.score` | `38-70` | `scorePassword` | **Ported**: empty password 0; length ratio; word runs `[^\W_]+` with the explicit `minwords !== 0` check; four ASCII classes; every ratio clamped to 1; product. Verified per factor and for the product. |
| `computeScore` | `73-86` | `computePasswordScore` | **Ported**: `req^4 * (0.5 + rec^2/2)`. Odoo's default `recommendations = recommendations` is self-referential and unusable when omitted; every caller passes the recommendations (`password_meter.js:43`), so the port defaults to `RECOMMENDED_POLICIES` instead. Verified for 0, 1, 0.53125 and 0.0625. |
| `recommendations` | `88-109` | `RECOMMENDED_POLICIES`, `scoreRecommendations` | **Ported**: the two Shay (2016) policies (2word16 and 3class12) and their maximum score. Verified. |

### Password meter (`static/src/password_meter.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Meter.passwordStrengthParams` | `21-33` | `classifyPasswordStrength`, `PASSWORD_STRENGTH_RANGES` | **Ported**: the first band with `value <= upperLimit`; weak up to 0.5, medium up to 0.99, strong up to 1. A value outside [0, 1] makes Odoo destructure `undefined`; the port throws a `RangeError` instead. Verified at each boundary. |
| `Meter.title` | `35-40` | `passwordMeterTitle` | **Ported**: `Required: %s` with the policy summary or `no requirements`, then the hint. Verified. |
| `Meter.value` | `42-44` | `computePasswordScore` | **Ported**: the combined score of the configured and recommended policies. |
| `Meter` template and props | `5-19` | none | **Out of scope**: OWL component, XML template and props validation. |

### Password field (`static/src/password_field.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PasswordField` | `11-37` | `getPasswordPolicy` | **Out of scope** as a component: the OWL field, the ORM service call and the policy/value state. Its only decision, building the policy from `get_password_policy`, is ported. |
| `passwordField` registry entry | `39-45` | none | **Out of scope**: field registry, display name and supported types. |

### Assets, CSS, translations and views

| Odoo 20 file | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `__manifest__.py` | `5-20` | none | **Out of scope**: dependency declaration (reflected in the tier), data files and asset bundles. |
| `static/src/css/*.css` | files | none | **Out of scope**: styling. |
| `i18n/*` | files | none | **Out of scope**: translations. The ported messages are the English source strings. |
| `views/res_users.xml`, `views/res_config_settings_views.xml` | files | none | **Out of scope**: UI views. |
| `auth_password_policy_portal`, `auth_password_policy_signup` | separate addons | none | **Out of scope** here: they only inject the parameter into the portal and signup context. |

## Gaps

No behavior of the pure subset is missing. The remaining differences are
intentional and listed here:

- The ORM models, writes, settings view, OWL components, assets and
  translations are out of scope; only their decisions are ported.
- `computeScore`'s self-referential default is replaced by
  `RECOMMENDED_POLICIES`, the value every Odoo caller passes.
- An out-of-range meter value throws a `RangeError` instead of Odoo's
  `TypeError` from destructuring `undefined`.
- Messages are English only, matching the source strings.