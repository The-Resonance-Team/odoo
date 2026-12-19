# Mail plugin

## Scope

Odoo 20 `mail_plugin` connects Odoo to the Gmail and Outlook browser addins. Its
whole Python side is three files: the `ir.http` Outlook bearer authentication
method, the authorization controller that issues a short-lived auth code and
exchanges it for a permanent API key, and the JSON controller the addin calls
for partner lookup/creation, record search, logging an email on a record and
fetching translations. The rest of the addon is presentation: the login views,
a digest tip, i18n catalogs and static images.

The rewrite adds `packages/addon-mail-plugin`: one root entry point,
`packages/addon-mail-plugin/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-mail-plugin` sits in tier 3, above `addon-mail` (tier 2) and level with
`addon-digest`/`addon-crm`. The package imports no addon today because every
cross-module helper is a plain callback.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail_plugin/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-mail-plugin` and unit-tested; it does
not mean the ORM wiring, HTTP routes, authentication mechanism or DML around it
is ported.

## Method mapping

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_auth_method_outlook` | `17-33` | `decideOutlookAuth` | **Ported** for the decision: a missing header and an unknown key are `Unauthorized` with a bearer challenge, one exact `Bearer ` prefix is stripped, and the key is checked against `odoo.plugin.outlook`. `res.users.apikeys._check_credentials`, `request.update_env` and `update_context` are the caller's. No Odoo test; derived from the source. |

### `Authenticate` (`controllers/authenticate.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `auth` | `21-32` | `planAuthPage` | **Ported** for the internal-user decision and the two template names; rendering is out of scope. No Odoo test; derived from the source. |
| `auth_confirm` | `34-56` | `computeAuthAppName`, `buildAuthRedirect` | **Ported** for `name = friendlyname if not info else 'friendlyname: info'` and the query merge: accepted adds `success=1`, `auth_code` and `state`, denied adds `success=0` and `state`, existing keys keep their position. Auth-code generation, the redirect response and relative redirect URLs are the caller's / a gap. |
| `auth_check_version` | `58-62` | `AUTH_CHECK_VERSION` | **Ported**: the constant `2`. |
| `auth_access_token` | `67-94` | `planAccessToken`, `resolveAccessTokenExpirationDays` | **Ported** for the decisions: absent or unverifiable code is `Invalid code`, a scope other than `outlook` is `Invalid scope`, the API-key scope is `odoo.plugin.<scope>`, and the expiration is the configured integer with 30 as default and fallback for values `<= 0`. `request.update_env(user=uid)` and `res.users.apikeys._generate` are the caller's. |
| `_get_auth_code_data` | `96-110` | `decodeAuthCode` | **Ported** for split, base64 decoding, signature verification, JSON parsing and the three-minute expiry. **Gap**: Odoo raises `ValueError`/`KeyError` on a malformed code or payload and the port returns null; Odoo compares naive UTC now with a local `fromtimestamp`, the port compares epoch seconds (identical on a UTC server). |
| `_generate_auth_code` | `112-128` | `encodeAuthCode` | **Ported** for the payload, Python `json.dumps(sort_keys=True)` formatting (including `ensure_ascii`), base64 encoding and `. ` joining. The HMAC secret/scope, the internal-user `NotFound` guard and the log line are the caller's. |

### `MailPluginController` (`controllers/mail_plugin.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res_partner_get` | `22-46` | `planPartnerGet` | **Ported** for the branching and response shapes: missing both arguments is an error with only `error`, an invalid email adds `partner: {}`, a notification address adds `partner: {}` and its message, otherwise the contact data. `browse().exists()`, `email_normalize`, `_find_aliases` and partner matching are the caller's. |
| `res_partner_create` | `49-56` | `planPartnerCreate`, `computePartnerPayload` | **Ported** for the existing/create decision and the payload of the result; `res.partner.create` is the caller's. |
| `_search_or_create_partner` | `58-72` | `planPartnerCreate` | **Ported**: invalid email or notification address is a bad request, the first truthy matched partner wins, otherwise the create values keep the raw email. |
| `redirect_to_record` | `74-78` | `planRecordRedirect` | **Ported** for the read-whitelist decision and the `(model, record id)` target; `int(record_id)` and `MailController._redirect_to_record` are the caller's. |
| `search_records` | `80-98` | `normalizeSearchTerms`, `planPartnerSearch` | **Ported**: a string query becomes one term, terms shorter than three characters are dropped, no term returns `([], 0)`, the read whitelist is checked first. |
| `_search_records` | `100-133` | `buildPartnerSearchDomain`, `planPartnerSearch` | **Ported** for the base res.partner guard, the alias-filtered domain (`email_normalized ilike`, `complete_name ilike`, `ref =`, `email ilike` ORed per term, `Domain.FALSE` when nothing is left) and the limit. `search`, `search_count` and the partner formatting are the caller's. |
| `log_mail_content` | `135-184` | `planLogMail`, `decodeAttachments`, `mailTimestampSeconds` | **Ported** for the write whitelist, the base64 attachment decoding, `int(timestamp / 1000)`, the `Sent on` info, the raw HTML body and the `Logged from` footer with markupsafe escaping, and the `message_post` keyword values. `fromtimestamp(...).date()` and `format_date` are the caller's (the port takes the formatted date); `message_post` is the caller's. |
| `get_translations` | `186-188` | `mergeTranslations` | **Ported** for the merge; the language lookup and `ir.http._get_translations_for_webclient` are the caller's. |
| `_get_partner_values` | `190-213` | `computePartnerPayload` | **Ported** for the field selection, `parent_name`, the avatar-presence image key, the write-access flag and the name fallback. `image_data_uri`, `check_access` and `parse_contact_from_email` are the caller's. |
| `_get_contact_data` | `215-223` | `planPartnerGet` (`PartnerContactData`) | **Ported** for the `{partner, can_create_partner}` shape; `has_access('create')` is the caller's. |
| `_mail_models_access_whitelist` | `225-227` | `mailModelsAccessWhitelist`, `isMailPluginModelAllowed` | **Ported**: `['res.partner']`, for every access. |
| `_translation_modules_whitelist` | `229-234` | `translationModulesWhitelist` | **Ported**: `['mail_plugin']`. |
| `_prepare_translations` | `236-246` | `mergeTranslations` | **Ported** for the per-module message merge; `request.env.user.lang` and the webclient translations call are the caller's. |

## Caller-supplied Odoo helpers

These are pure in Odoo too, but belong to other modules; the package takes them
as callbacks or values instead of duplicating them.

| Odoo helper | Source | Port seam |
| --- | --- | --- |
| `tools.email_normalize` | `odoo/tools/mail.py:894-928` | `normalizeEmail` |
| `tools.parse_contact_from_email` | `odoo/tools/mail.py:1118-1148` | `parseContactFromEmail` |
| `image_data_uri` | `odoo/tools/image.py:569-578` | `PartnerRecord.avatarDataUri` |
| `format_date` | `odoo/tools/misc.py` | `LogMailInput.formattedDate` |
| `mail.alias.domain._find_aliases` | `addons/mail/models/mail_alias_domain.py:203-260` | `findAliases` |
| `mail.thread._partner_find_from_emails_single`, `_mail_find_partner_from_emails` | `addons/mail/models/mail_thread.py` | `findPartnerByEmail`, `findPartnersByEmail` |
| `res.partner.check_access`, `has_access` | `odoo/models.py` | `PartnerRecord.canWrite`, `canCreatePartner` |
| `odoo.tools.misc.hmac` | `odoo/tools/misc.py:1797-1825` | `sign` / `verify` callbacks |

## IAP and enrichment

The manifest sets `iap_paid_service: True`, but the pinned addon has no IAP
Python code: no model, no credit check, no enrichment call. `tests/common.py`
still patches `_iap_enrich` and posts to `/mail_plugin/partner/enrich_and_create_company`,
routes that do not exist at this pin, so those test helpers are stale. No IAP
credit decision is ported here; `iap.account` credits are covered by
`addon-iap` and `docs/diff/iap.md`. This is **out of scope** (absent at the pin).

## Out of scope

- Views and data: `views/mail_plugin_login.xml`, `data/digest_tips.xml`.
- Translations and assets: `i18n/*`, `static/*`, and the manifest flags
  (`auto_install`, `iap_paid_service`).
- HTTP routing, CORS, the `outlook` auth method registration, API-key
  storage/validation, sessions, `request.update_env`/`update_context`.
- ORM reads/writes: `browse`, `exists`, `search`, `search_count`, `create`,
  `message_post`, access checks and the redirect response.
- `MailController._redirect_to_record` and the `portal` mail controller base.

## Unknown

- No differential run against Odoo. `mail_plugin` ships only
  `tests/test_controller.py`; its single test covers the default-from alias
  case through the HTTP routes, and the controller test suite does not cover
  the auth code exchange.
- Exact `werkzeug.urls` parity for exotic redirect URLs: the port handles
  absolute URLs and common query encoding, not every URL form.
- `datetime.utcnow() - fromtimestamp(ts)` mixes UTC and local time in Odoo, so
  the effective auth-code window depends on the server timezone; the port uses
  plain epoch seconds.

## Intentional differences

- Odoo `False` is `null` in payload values; optional keys (`image`,
  `partner`, `error`) are present only when Odoo sets them.
- `BadRequest`, `Forbidden` and `Unauthorized` become typed plan variants
  (`kind: 'bad-request'`, `'forbidden'`, `'unauthorized'`) instead of raised
  HTTP exceptions.
- A malformed auth code or payload returns null instead of raising
  `ValueError`/`KeyError`; the payload fields are type-checked.
- Invalid attachment base64 throws a plain `Error` instead of
  `binascii.Error`.
- `int(timestamp / 1000)`, the local date conversion and `format_date` are the
  caller's, so the port has no timezone-dependent behavior.
