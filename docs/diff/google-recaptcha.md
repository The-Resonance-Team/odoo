# Google reCAPTCHA

## Scope

Odoo 20 `google_recaptcha` wires reCAPTCHA v3 into public forms: it exposes the
site key in the session info, checks the posted token before handling a
request, and verifies the token against Google's siteverify endpoint. This
slice adds the pure behavior in `packages/addon-google-recaptcha`: one root
entry point, `packages/addon-google-recaptcha/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-google-recaptcha` sits in tier 1 next to
`addon-base`, because its only Odoo dependency is `base_setup`.

The HTTP call, the request/session plumbing, the asset loading, the DOM
interaction and the settings views are not ported. `RecaptchaVerifyCall` is
the caller-supplied seam for the siteverify POST, and the frontend helpers take
the grecaptcha call and the already-read DOM state as inputs.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/google_recaptcha/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-google-recaptcha` and
unit-tested; it does not mean the ORM fields, controllers, assets, views, SQL
or HTTP around it are ported.

## Method mapping

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `session_info` | `16-18` | none | **Out of scope**: session plumbing; the decision it delegates to is ported. |
| `get_frontend_session_info` | `20-23` | none | **Out of scope**: session plumbing; same decision. |
| `_add_public_key_to_session_info` | `25-33` | `addPublicKeyToSessionInfo` | **Ported**: the site key is added only when it is non-empty and `enable_recaptcha` is truthy (default True). Odoo mutates the dict in place; the port does too. Verified for a set key, an empty key, no key, disabled and enabled. |
| `_verify_request_recaptcha_token` | `35-60` | `takeRecaptchaToken`, `planRecaptchaRequestCheck` | **Ported** for the decision: a disabled setting skips the check, the token is popped with a False default, `is_human`/`no_secret` pass, and the remaining results map to the ValidationError/UserError type and English message. Reading `request`, raising, and translating are the caller's. Verified for every result and for the pop. |
| `_verify_recaptcha_token` | `62-120` | `buildRecaptchaVerifyPayload`, `classifyRecaptchaResponse`, `classifyRecaptchaVerifyOutcome`, `verifyRecaptchaToken` | **Ported** for the decision: no private key is `no_secret` without a call; otherwise the siteverify payload is built, the minimum score defaults to 0.7 and the response is classified. The POST, the two-second timeout, logging and the `requests` timeout distinction are the caller's transport (`RecaptchaVerifyCall`). Verified for the score threshold, missing score, action mismatch and missing action, every error code and its order, malformed bodies, timeout and failure. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `enable_recaptcha` | `9` | `RECAPTCHA_CONFIG_KEYS.enabled`, `DEFAULT_RECAPTCHA_ENABLED`, `resolveRecaptchaEnabled` | **Ported** for the config key, the True default and the fallback on a missing value. The field, its group and the view are out of scope. |
| `recaptcha_public_key` | `10` | `RECAPTCHA_CONFIG_KEYS.publicKey`, `RECAPTCHA_SESSION_PUBLIC_KEY` | **Ported** for the config key and the session key the frontend reads. The field is out of scope. |
| `recaptcha_private_key` | `11` | `RECAPTCHA_CONFIG_KEYS.privateKey` | **Ported** for the config key. The field is out of scope. |
| `recaptcha_min_score` | `12-17` | `RECAPTCHA_CONFIG_KEYS.minScore`, `DEFAULT_RECAPTCHA_MIN_SCORE`, `resolveRecaptchaMinScore` | **Ported** for the config key, the 0.7 default and the fallback on a missing value. The field, its help text and the view are out of scope. |

### Frontend (`static/src/js/recaptcha.js`, `static/src/interactions/recaptcha_form.js`)

| Odoo 20 member | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ReCaptcha.constructor` | `recaptcha.js:9-11` | `isRecaptchaClientEnabled` | **Out of scope** for the `session` read; the key check it enables is ported. |
| `ReCaptcha.loadLibs` | `recaptcha.js:18-25` | `isRecaptchaClientEnabled`, `buildRecaptchaScriptUrl` | **Ported** for the key check and the URL (the site key is `encodeURIComponent`-ed in the render parameter). Loading the script, awaiting `grecaptcha.ready` and querying the badge are out of scope. Verified for set/empty keys and URL encoding. |
| `ReCaptcha.getToken` | `recaptcha.js:34-50` | `resolveRecaptchaToken` | **Ported** for the decision: no public key returns the disabled message without calling grecaptcha; otherwise the execute result is the token and a rejection is the invalid-site-key error. The grecaptcha call and translation are the caller's. Verified for each branch. |
| `RecaptchaForm.selector`, `dynamicContent`, `setup`, `willStart` | `recaptcha_form.js:10-21` | none | **Out of scope**: interaction registration and DOM setup. |
| `RecaptchaForm.onSubmit` | `recaptcha_form.js:26-48` | `resolveRecaptchaAction`, `planRecaptchaFormSubmit` | **Ported** for the decision: an existing `recaptcha_token_response` input stops the interaction; otherwise the event is prevented, the action defaults to `generic`, a hidden input is inserted only for a truthy token (never an "undefined" value) and the form is submitted. Creating elements, inserting them and submitting are the caller's. Verified for each branch. |
| registry registration | `recaptcha_form.js:52-54` | none | **Out of scope**: web registry wiring. |

### Other addon files

| File | Status |
| --- | --- |
| `data/neutralize.sql` | **Out of scope**: SQL that empties both key parameters during neutralization. |
| `views/res_config_settings_view.xml` | **Out of scope**: settings form view. |
| `static/src/xml/recaptcha.xml`, `static/src/scss/recaptcha.scss` | **Out of scope**: template and styling. |
| `i18n/*.po`, `__manifest__.py`, `__init__.py` | **Out of scope**: translations, module metadata and imports. |

## Verified versus unknown

**Verified** by `packages/addon-google-recaptcha/tests/` (37 tests across four
files): the config keys and defaults, the session public-key decision, the
siteverify payload, the score and action classification, every Google error
code and its first-match order, malformed/missing fields, transport timeout and
failure, the request token pop and result-to-exception mapping, the script URL,
the token result branches and the form-submit plan. Expected values are
transcribed from the Odoo source; the addon ships no tests of its own and no
differential run against a live Odoo is included.

**Unknown**: the real Google siteverify responses and their score distribution,
`requests`' exact encoding of the False token and None remote address, the
two-second timeout behavior, `ir.config_parameter` cache invalidation, session
info serialization, grecaptcha's runtime behavior and translations, the DOM
interaction lifecycle, the settings view, and the neutralize SQL.

## Intentional differences

- Odoo's `False`/`None` are `null`/`undefined`; `takeRecaptchaToken` returns
  `false` when the parameter is absent, like `dict.pop(key, False)`.
- The HTTP call is behind `RecaptchaVerifyCall`. Odoo distinguishes a
  `requests` timeout from every other exception; the caller's transport returns
  `{kind: 'timeout'}` or `{kind: 'failure'}` to keep that distinction.
- A present but non-numeric `score` raises `TypeError`, because Odoo's
  `score < min_score` comparison sits outside its try block and Python raises.
  A missing score is `False` and therefore below a positive minimum.
- Exception classes become `errorType` values (`validation`/`user`); the
  messages are the English source strings and callers translate.
- `resolveRecaptchaToken` takes the grecaptcha call as a callback instead of
  reading the global `window.grecaptcha`.
