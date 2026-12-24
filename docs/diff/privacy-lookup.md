# privacy_lookup

Pure `privacy_lookup` decisions live in
`packages/addon-privacy-lookup/lib/` and are exported from
`@odoo/addon-privacy-lookup`. The SQL lookup, ORM models, transient wizard
actions, views, security and translations are not ported. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/privacy_lookup` (Odoo 20): `models/privacy_log.py` (anonymization
helpers and log create override), `models/res_partner.py` (privacy lookup
action), and `wizard/privacy_lookup_wizard.py` (lookup query, log posting,
execution/records description and line actions). Storage-backed behavior
(models, fields, SQL query, ORM writes, actions, views, access rules) is out of
scope except for the pure decisions below.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Privacy log fields | `privacy.log` fields (`models/privacy_log.py:10-20`) | none | Out of scope (storage). |
| Log create anonymization | `create` (`privacy_log.py:22-27`) | none | Out of scope (ORM create override); calls the ported anonymizers. |
| Name anonymization | `_anonymize_name` (`privacy_log.py:29-35`): empty -> `''`, email-shaped -> email anonymization, else first char kept per space-separated token | `anonymizeName` | Ported, verified against source. Evidence: `tests/privacy-lookup.test.ts`, after `test_wizard` (`tests/test_privacy_wizard.py:36-39`, `anonymized_name == 'R***** T**'`). |
| Email anonymization | `_anonymize_email` (`privacy_log.py:37-48`): mask dot-segments of local part and domain; keep `gmail.com`/`hotmail.com`/`yahoo.com` whole and keep the TLD; invalid input returns a `UserError` object | `anonymizeEmail`, `InvalidPrivacyEmailError` | Ported, verified against source for valid input. Evidence: `tests/privacy-lookup.test.ts`, after `test_wizard` (`tests/test_privacy_wizard.py:36-39`, `anonymized_email == 'r*****.t**@gmail.com'`). Invalid input throws `InvalidPrivacyEmailError` (see intentional differences). |
| Partner privacy lookup action | `res.partner.action_privacy_lookup` (`models/res_partner.py:11-18`) | none | Out of scope (action/env/xmlid). |
| Wizard fields / transient model | `privacy.lookup.wizard`, `privacy.lookup.wizard.line` fields | none | Out of scope (storage, transient model). |
| Line count / display name | `_compute_line_count` (:27-30), `_compute_display_name` (:32-33) | none | Out of scope (ORM compute/display). |
| Query model blacklist | `_get_query_models_blacklist` (`wizard/privacy_lookup_wizard.py:34-50`) | `getQueryModelsBlacklist` | Ported, verified against source. Evidence: `tests/privacy-lookup.test.ts`. |
| Lookup query build | `_get_query` (:52-190) | none | Out of scope (SQL, env, model introspection, `email_normalize`, xmlid resolution). |
| Lookup action / open lines | `action_lookup` (:192-198), `action_open_lines` (:270-274) | none | Out of scope (ORM/SQL/action). |
| Log posting | `_post_log` (:200-211) | none | Out of scope (ORM create/write). |
| Execution details aggregation | `_compute_execution_details` (:213-217) | none | Out of scope (ORM compute/post); the per-line detail format is ported below. |
| Records description | `_compute_records_description` (:219-235): one line per model with count and `#id` list; debug mode prefixes `name - model` | `formatRecordsDescription`, `PrivacyRecordLine` | Ported, verified against source. Evidence: `tests/privacy-lookup.test.ts`, after `test_wizard` (`tests/test_privacy_wizard.py:41-43`, `records_description == 'Contact (1): #<id>'`). |
| Line execution detail format | `_onchange_is_active` (:325-331) and `action_unlink` (:337-341): `Archived/Unarchived/Deleted <model name> #<id>` | `formatExecutionDetail` | Ported, verified against source. Evidence: `tests/privacy-lookup.test.ts`, after `test_wizard` (`tests/test_privacy_wizard.py:36-45`). |
| Line resource ref / active / name computes | `_compute_resource_ref`, `_set_resource_ref`, `_compute_has_active`, `_compute_res_name` (:292-323) | none | Out of scope (ORM browse/access check/display name). |
| Line archive/delete actions | `_onchange_is_active` write, `action_unlink`, `action_archive_all`, `action_unlink_all`, `action_open_record` (:325-366) | none | Out of scope (ORM write/unlink/action). |

## Unknown

- `_anonymize_email` returns a `UserError` object (not raised) when the input
  is falsy or missing `@` (`privacy_log.py:45-46`). The observable effect of
  storing that object during `privacy.log.create` was not executed against a
  running Odoo; the port treats invalid input as an error.
- The anonymizer is only exercised by `test_wizard` with a single name/email
  pair; other token shapes (single-word names, extra spaces, multiple dots,
  non-ASCII) are not covered by Odoo tests.
- The SQL lookup (`_get_query`) includes model-introspection and
  email-normalization decisions that are not ported; lookup completeness is
  unknown here.

## Intentional differences

- Invalid email input throws `InvalidPrivacyEmailError` instead of returning an
  Odoo `UserError` object as in source; the message matches
  `_("This email address is not valid (%s)", label)`.
- Record ids are plain numbers and strings are plain strings; there is no ORM
  recordset, xmlid resolution or translation.
- `formatRecordsDescription` takes explicit record lines and an
  `includeModelTechnicalName` flag instead of reading `line_ids` and
  `base.group_no_one` from the environment.
