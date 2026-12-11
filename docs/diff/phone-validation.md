# Phone validation

## Scope

Odoo 20 `phone_validation` validates and formats phone numbers, keeps a
`phone.blacklist` model, and adds the `mail.thread.phone` mixin plus small
mail.activity hooks. This slice adds the pure behavior in
`packages/addon-phone-validation`: one root entry point,
`packages/addon-phone-validation/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-phone-validation` sits in tier 2 next to
`addon-mail` (its Odoo dependency) and above `addon-base` (tier 1).

The real `phonenumbers` library is not ported. `PhoneNumberProvider` is the
caller-supplied seam for parse/format/possible/valid/region operations; the
package ports the decisions around it.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/phone_validation/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-phone-validation` and
unit-tested; it does not mean the ORM wiring, SQL, indexes, access rules,
mail logging or DML around it are ported. The model files total 723 lines;
`models/__init__.py` is the import list.

## Method mapping

### `base` phone helpers (`models/models.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_phone_get_number_fields` | `16-21` | `getNumberFields` | **Ported**, verified for mobile before phone regardless of model order and for a model without phone fields. |
| `_phone_get_country` | `23-46` | `getCountryByRecord` | **Ported** for the country decision: the record country wins, otherwise the first country of each partner field in order (the last non-empty field wins, as Odoo's loop does). Partner recordsets and `_mail_get_partner_fields` are inputs. |
| `_phone_get_country_field` | `48-51` | `getCountryField` | **Ported**, verified with and without `country_id`. |
| `_phone_format` | `53-96` | `resolvePhoneNumber`, `resolvePhoneCountry`, `formatRecordPhone` | **Ported** for the decision: explicit number, then field, then first non-empty number field; explicit country, then record country, then company country; E164 by default and a non-raising failure. `ensure_one` and recordset lookups stay in the caller. |
| `_phone_format_number` | `98-116` | `formatPhoneNumber` | **Ported**, verified for an empty number, a failure returning null, a failure raising on request and E164 default. |
| `_phone_get_formatted` | `118-131` | `formatPhoneForDisplay` | **Ported**, verified for an empty number, an INTERNATIONAL value and the raw-number fallback. |
| `_phone_update_companion_fields` | `133-145` | `companionPhoneFields` | **Ported** for the companion field names; the writes and the per-record loop are the caller's. |
| `_phone_get_recipients_info` | `147-246` | `getRecipientsInfo` | **Ported** for the decision: first formattable record number, then first formattable partner number, then first raw fallback; `forceField` and `partnerFallback` honored. Verified for each branch. Partners are returned by index; formatting results are inputs. |

### `phone.blacklist` (`models/phone_blacklist.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields and unique constraint | `15-21` | none | **Out of scope**: schema, already storage work. |
| `create` | `24-59` | `planBlacklistCreate` | **Ported** for the decision: sanitize, deduplicate, reactivate matching inactive entries unless the request keeps them inactive, create only missing numbers, preserve request order. Verified for dedupe/activation/creation and keep-inactive. The sanitizer (and its `UserError` wrapping) and the DML are the caller's. |
| `write` | `61-68` | `sanitizeBlacklistWrite` | **Ported** for sanitizing a written number; the ORM write is the caller's. |
| `_search_number` | `70-76` | `sanitizeBlacklistSearch` | **Ported** for the sanitize step of `in`/`not in` and single values, with the unchanged-number fallback. Verified against `test_sanitize_search`'s input; the domain and ORM search are the caller's. |
| `add` | `78-80` | `planBlacklistAdd` | **Ported** through `_add`; the sanitize call is the caller's. |
| `_add` | `82-102` | `planBlacklistAdd` | **Ported**: existing entries, numbers to create and the newly created numbers. Verified. Message logging and mail posting are out of scope. |
| `remove` | `104-106` | `planBlacklistRemove` | **Ported** through `_remove`; the sanitize call is the caller's. |
| `_remove` | `108-127` | `planBlacklistRemove` | **Ported**: entries to archive and missing numbers to create inactive. Verified. Message logging and mail posting are out of scope. |
| `phone_action_blacklist_remove` | `129-137` | none | **Out of scope**: UI action dictionary. |
| `action_add` | `139-140` | none | **Out of scope**: DML wrapper. |

### `mail.thread.phone` (`models/mail_thread_phone.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PHONE_REGEX_PATTERN` | `10` | `stripPhoneFormatting` | **Ported**, verified for whitespace, backslash, dot, slash, parentheses and hyphen removal. |
| computed fields | `33-51` | none | **Out of scope**: schema and search attributes. |
| `_phone_get_phone_mobile_search_fields` | `54-66` | `getPhoneMobileSearchFields` | **Ported**, verified for stored-field filtering and the appended `phone_sanitized`. |
| `init` | `68-90` | none | **Out of scope**: indexes and DDL. |
| `_search_phone_mobile_search` | `92-146` | `planPhoneMobileSearch` | **Ported** for the decision tree: `in` recursion, negative operators, the empty/true branches, the minimum length, the operator mapping, the `+`/`00` dual term and the plain term. Verified for each branch. SQL execution is the caller's. |
| `_compute_phone_sanitized` | `148-157` | `computePhoneSanitized` | **Ported**, verified for the first formattable field and for none. Odoo leaves the value unbound with no number field; the port returns null. |
| `_compute_phone_formatted` | `159-162` | `computePhoneFormatted` | **Ported**, verified with a formatted number and an empty one. |
| `_compute_blacklisted` | `164-180` | `computeBlacklisted` | **Ported**, verified for a blacklisted number, a number outside the blacklist, and the last-field-wins `phone_blacklisted` behavior. The blacklist search is an input. |
| `_search_phone_sanitized_blacklisted` | `182-204` | `planSearchSanitizedBlacklisted` | **Ported** for the operator decision (`in`, `not in`, not implemented); the join and SQL are the caller's. |
| `_assert_phone_field` | `206-210` | `checkPhoneField` | **Ported**, verified for a char field, no number field and a non-char field. |
| `_phone_get_sanitize_triggers` | `212-220` | `getSanitizeTriggers` | **Ported**, verified for the full trigger list, no number field and no country field. |
| `_phone_set_blacklisted`, `_phone_reset_blacklisted` | `222-226` | none | **Out of scope**: thin sudo wrappers over `phone.blacklist._add`/`_remove`, whose decisions are ported as `planBlacklistAdd`/`planBlacklistRemove`. |
| `phone_action_blacklist_remove` | `228-239` | none | **Out of scope**: access check and UI action. |

### Mail hooks and user/partner models

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `mail.activity._get_phone_number_from_record` | `mail_activity.py:9-14` | `getPhoneNumberFromRecord` | **Ported**, verified for the formatted number, the raw fallback, the first non-empty field and none. Derived from `test_call_activity_phone` and `test_call_activity_phone_falls_back_on_raw_phone`. |
| `mail.activity.mixin._activity_schedule_postprocess` | `mail_activity_mixin.py:9-25` | `planActivitySchedulePhone` | **Ported** for the decision: only phonecall activities with a phone, and only a single writable partner without a phone gets it. Verified for each condition, including the multiple-partners case from `test_call_activity_schedule_does_not_update_multiple_related_partners`. The browse, partners and write are the caller's. |
| `res.partner` inheritance | `res_partner.py:6-8` | none | **Out of scope**: the model only inherits the mixin; the behavior is mapped above. |
| `res.users._deactivate_portal_user` | `res_users.py:10-31` | `collectPortalNumbersToBlacklist` | **Ported** for collecting the formattable numbers per user (a later user wins for a duplicate number). The deactivation, blacklist add and message log are the caller's. |

### Supporting `tools/phone_validation.py`

These helpers are not in `models/` but they own the parse/format decisions the
model methods call; they are ported behind the provider seam.

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `phone_parse` | `20-70` | `parsePhone` | **Ported** for the decision: parse, re-parse the INTERNATIONAL form, impossible-number branches (invalid country, too short, too long with the `+`/`00` retry), then validity. Verified for the retry success and failure paths and the parse error. The provider owns the metadata. |
| `phone_format` | `72-111` | `formatPhone` | **Ported** for the format choice (E164, RFC3966, INTERNATIONAL when forced or foreign, NATIONAL otherwise) and the non-raising fallback. Verified for each format and the fallback. |
| `phone_get_country_code_for_number` | `113-115` | `getRegionData` | **Ported** as the `code` of the region data. |
| `phone_get_region_data_for_number` | `117-131` | `getRegionData` | **Ported**, verified for the Belgian number of `test_get_region_data_for_number` and the empty fallback. |
| `ImportError` fallback | `133-160` | none | **Out of scope**: the provider decides what happens when the library is missing. |

## Verified versus unknown

**Verified** by `packages/addon-phone-validation/tests/` (90 tests across five
files): number-field and country-field selection, record country resolution,
number/country resolution and E164 formatting, recipient info branches,
blacklist create/write/search/add/remove plans and portal number collection,
the phone mobile search decision tree, sanitized/formatted/blacklisted
computes, phone field checks and triggers, activity phone selection and
schedule assignments, and the parse/format/region decisions with a fake
provider. Expected values are transcribed from the Odoo source and the named
Odoo tests; no differential run against a live Odoo is included.

**Unknown**: the real `phonenumbers` metadata behavior (country inference from
national prefixes, the Brazil/Mexico/Ivory Coast/... patches tested by
`test_phonenumbers_patch.py` and `test_phone_format_e164_brazil`/`_mexico`),
exact translated `UserError` messages, ORM compute/store/depends wiring and
recompute triggers, multi-record `ensure_one` behavior, company-dependent
country values, SQL execution and the trigram indexes, access rules,
blacklist DML and mail logging, mail posting, the wizard/controller/views, and
`res.partner`/`res.users` ORM integration.

## Intentional differences

- Odoo's `False` is `null`; partners are returned as indices instead of
  recordsets.
- `phonenumbers` is behind `PhoneNumberProvider`; the provider owns all
  metadata and the `ImportError` behavior.
- `UserError` becomes `PhoneValidationError` with a stable code and the
  English source message; callers translate.
- `_phone_get_recipients_info` zips the filtered raw numbers with the
  unfiltered field list, so a missing earlier field shifts `field_store`. The
  port keeps each value paired with its actual field.
- `_compute_phone_sanitized` would raise an unbound-local error with no number
  field; the port returns null.
- `formatPhone` takes the country dialing code as a number or null; Odoo
  compares whatever `country.phone_code` holds with Python's `!=`.
- Blacklist and mail-thread search functions return a plan or sanitized
  values; the caller builds the domain/SQL and executes it.

## Evidence

`odoo-old/addons/phone_validation/models/*.py`,
`odoo-old/addons/phone_validation/tools/phone_validation.py`,
`odoo-old/addons/phone_validation/tests/test_phonenumbers.py`,
`test_phonenumbers_blacklist.py`, `test_mail_activity_schedule.py`, and the
tests under `packages/addon-phone-validation/tests/`.
