# Cloudflare Turnstile

## Scope

Odoo 20 `website_cf_turnstile` puts a Cloudflare Turnstile widget on website
forms: an `ir.http` override verifies the submitted token against Cloudflare's
siteverify API, two `res.config.settings` fields store the site and secret
keys, and frontend interactions insert the widget. This slice adds the pure
behavior in `packages/addon-website-cf-turnstile`: one root entry point,
`packages/addon-website-cf-turnstile/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-cf-turnstile` sits in tier 1 because
it imports no other addon. Its Odoo dependency `website` is not ported, and the
ported decisions are standalone.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_cf_turnstile/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-website-cf-turnstile` and
unit-tested; it does not mean the ORM wiring, HTTP, DOM, QWeb rendering,
assets or translations around it are ported.

## Method mapping

### `models/ir_http.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_frontend_session_info` | `17-25` | `withTurnstileSiteKey` | **Ported, verified** for adding the site key and keeping the rest of the session info, and for an empty key adding nothing. The `ir.config_parameter` lookup, sudo and the session object are the caller's. |
| `_verify_request_recaptcha_token` | `28-48` | `takeTurnstileToken`, `getTurnstileVerificationFailure` | **Ported, verified** for the token pop and the result-to-exception mapping: accepted (`is_human`, `no_secret`), ValidationError (`wrong_secret`, `wrong_token`), UserError (`timeout`, `bad_request`) and the suspicious fallback for `wrong_action`/`is_bot`. The `super()` recaptcha chain, translation and raising are the caller's. |
| `_verify_turnstile_token` | `51-104` | `decideTurnstileResult` (`interpretTurnstileResponse`, `turnstileResultForRequestFailure`, `buildTurnstileVerifyPayload`) | **Ported, verified** for: the no-secret short-circuit, success without action, a matching action, a mismatching action, an empty action not compared, a missing action key as `bad_request`, every `error-codes` mapping and first-known-code order, an unknown code as `is_bot`, and timeout/other request failures. The `requests.post`, secret lookup and logging are the caller's. |

### `models/res_config_settings.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `turnstile_site_key`, `turnstile_secret_key` fields | `9-10` | `TURNSTILE_SETTING_FIELDS` | **Ported, verified** for names, labels, config parameters and groups. The model, view and stored settings are out of scope. |

### `data/neutralize.sql`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| neutralize the Turnstile parameters | `1-4` | `TURNSTILE_NEUTRALIZED_PARAMS`, `neutralizeTurnstileParameters` | **Ported, verified** for blanking the two existing keys and keeping the others; absent keys are not created. The SQL execution is the caller's. |

### `static/src/interactions/turnstile.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `turnstileURL` | `6` | `TURNSTILE_SCRIPT_URL` | **Ported, verified**. |
| constructor appearance (`cf=show`) | `9-10` | `turnstileAppearance` | **Ported, verified** for `cf=show` and every other search. |
| constructor callback names | `13-15` | `turnstileCallbackNames` | **Ported, verified** for the per-id names. `uniqueId` is the caller's. |
| container template values | `17-25` with `turnstile.xml:3-15` | `turnstileContainerAttributes` | **Ported, verified** for the defaults, the given values, the empty-string fallbacks, and sitekey/style rendering. QWeb rendering is the caller's. |
| `throwTurnstileErrorCode` | `29-33` | `TURNSTILE_ERROR_MESSAGE`, `isTurnstileError` | **Ported** for the message and the guard; the global callback and throw are the caller's. |
| success callback | `34-45` | `TURNSTILE_VALIDATION_SUCCESS` | **Ported** for the values applied to the validation input; the DOM query and mutation are gaps. |
| become-visible callback | `47-49` | none | **Out of scope**: DOM style mutation. The initial `display: none;` style is part of `turnstileContainerAttributes`. |
| `script1El` | `50-51` | none | **Out of scope**: unused DOM element. |
| remote script template values | `57-59` with `turnstile.xml:16-18` | `turnstileRemoteScript` | **Ported, verified** for loading api.js only before the library rendered and for the script id/class. |
| validation input | `61-65` | `TURNSTILE_VALIDATION_INPUT` | **Ported, verified**. |
| `clean` | `78-85` | `TURNSTILE_CLEANUP_SELECTORS` | **Ported** for the selectors and classes; the DOM removal is a gap. |
| `disableSubmit` | `87-94` | `shouldDisableTurnstileSubmit`, `TURNSTILE_DISABLED_CLASSES` | **Ported, verified** for the disabled/no_auto_disable checks; the class mutation is the caller's. |
| `insertScripts` | `100-106` | `turnstileRemoteScript` | **Ported** for the remote-script decision; the appends are gaps. |
| `render` | `111-121` | `shouldRenderTurnstile` | **Ported, verified** for the library/container/iframe conditions; `window.turnstile.render` is the caller's. |

### `static/src/interactions/turnstile_captcha.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `selector` | `9` | `TURNSTILE_CAPTCHA_SELECTOR` | **Ported, verified**. |
| `willStart`, `destroy` | `11-13`, `32-35` | `TURNSTILE_CLEANUP_SELECTORS` | **Gap**: the interaction lifecycle and DOM cleanup are not ported. |
| `start` | `15-27` | `shouldInsertTurnstileCaptcha`, `turnstileCaptchaAction`, `TURNSTILE_SUBMIT_BUTTON_SELECTOR` | **Ported, verified** for the insertion decision and the action default; the DOM insertion, submit disabling and render are the caller's/gaps. |
| registry registration | `38-41` | none | **Out of scope**: asset/registry wiring. |

### `static/src/interactions/form.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `start` | `12-28` | `shouldInsertTurnstileInWebsiteForm`, `TURNSTILE_WEBSITE_FORM_ACTION`, `TURNSTILE_FORM_SEND_SELECTOR` | **Ported, verified** for the opt-out/no-widget/site-key decision and the constants; the patch, `super`, DOM insertion and render are gaps. |
| `destroy` | `35-38` | `TURNSTILE_CLEANUP_SELECTORS` | **Gap**: the interaction lifecycle and DOM cleanup are not ported. |

### `static/src/interactions/error_handler.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `turnstileErrorHandler` | `6-21` | `isTurnstileError`, `TURNSTILE_ERROR_DIALOG_TITLE`, `turnstileErrorTraceback` | **Ported, verified** for the guard, the title and the traceback text; the dialog service and the `error.event.error.code` shape are the caller's. |
| registry registration | `23` | none | **Out of scope**: registry wiring. |

### `static/src/interactions/turnstile.xml`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `turnstile_container` template | `3-15` | `turnstileContainerAttributes` | **Ported, verified**; QWeb rendering is out of scope. |
| `turnstile_remote_script` template | `16-18` | `turnstileRemoteScript` | **Ported, verified**; QWeb rendering is out of scope. |

### Remaining addon files

| Odoo 20 file | Rewrite | Status |
| --- | --- | --- |
| `views/res_config_settings_view.xml` | none | **Out of scope**: view architecture. |
| `__manifest__.py` and assets | none | **Out of scope**: manifest and asset bundles. |
| `i18n/*.po` | none | **Out of scope**: translations; the ported functions return English msgids. |
| `static/tests/interactions/form.test.js`, `static/tests/interactions/turnstile_captcha.test.js` | decisions above | The Hoot tests are DOM interaction tests. Their pure expectations are ported: a form with a site key and no existing `.s_turnstile` gets one script, and cleanup removes it. The DOM harness is not ported. |

## Gaps

- The HTTP POST to Cloudflare siteverify, timeout detection and error logging
  are not ported; `decideTurnstileResult` accepts the outcome.
- The `ir.config_parameter` storage, the `res.config.settings` model and view,
  the `ir.http` override, the Odoo session/request objects and the `super()`
  recaptcha chain are not ported.
- The interactions are not ported: DOM insertion and removal, global
  callbacks, submit disabling, `window.turnstile.render`, the dialog service
  and registry wiring. Only their decisions are.
- QWeb rendering, assets and translations are not ported.
- The error handler reads `error.event.error.code`; the ported traceback takes
  the code as a value, and that property shape is not verified.
- The addon has no Python test module; only the two static Hoot tests exist.

## Verified versus unknown

**Verified** by `packages/addon-website-cf-turnstile/tests/` (70 tests across
three files): the session site key, the token pop and the result-to-exception
mapping, the verification result tree (success/action variants, every known
error code, unknown codes, missing action key, request failures, the no-secret
short-circuit), the verify payload, the settings field list and config keys,
the neutralize transform, the frontend appearance, container and remote-script
attributes, the submit disabling, insertion and render decisions, the cleanup
selectors and constants, and the error handler guard, title and traceback.
Expected values are transcribed from the Odoo source and the named Hoot tests;
no differential run against a live Odoo is included.

**Unknown**: the live Cloudflare siteverify responses and their error codes,
the actual `requests` encoding of a missing token and remote IP, the DOM and
interaction lifecycle behavior covered by the Hoot tests, the
`error.event.error.code` property shape, and the translated exception
messages.

## Intentional differences

- A missing token is the empty string in the payload (Odoo's `requests`
  encodes `False` as `False`); a null remote IP is omitted (Odoo's `requests`
  drops `None`).
- The container class whitespace is normalized; QWeb interpolates an
  undefined `additionalClasses` as a trailing space.
- Results are string-literal unions and params are plain objects instead of
  Odoo recordsets, requests and config parameters.