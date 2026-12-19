# Website form

## Scope

Odoo 20 folded the former `website_form` addon into the `website` module, so
the reference path `addons/website_form` does not exist in the pinned
checkout. The behavior is read from:

- `addons/website/models/website_form.py` (models)
- `addons/website/controllers/form.py` (the form controller and its pure helpers)
- `addons/website/static/src/builder/plugins/form/utils.js` (form builder helpers)
- `addons/website/static/src/snippets/s_website_form/form.js` (client submission)

This slice adds `packages/addon-website-form`: one root entry point,
`packages/addon-website-form/index.ts`, with `lib/` private. Tests import only
that root file. The package is declared in tier 4 of
`.dependency-cruiser.cjs`, the website layer; it imports no other addon yet.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-website-form` and unit-tested;
it does not mean the ORM wiring, HTTP routing, SQL, access rules, views or DML
around it are ported.

## Method mapping

### `website` (`models/website_form.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_website_form_signature` | `18-23` | `buildWebsiteFormSignaturePayload`, `signWebsiteFormPayload` | **Ported** for the signed tuple and HMAC-SHA256 of `repr((scope, payload))`. The `database.secret` read is the caller's. Verified with an independent openssl HMAC vector. |
| `_get_website_form_signature_fields` | `26-29` | `getWebsiteFormSignatureFields` | **Ported**: mail.mail signs `email_to`, `email_cc`, `email_bcc`; other models sign nothing. |
| `_website_form_last_record` | `31-35` | none | **Out of scope**: request session and ORM browse. |
| `website_form_access`, `website_form_default_field_id`, `website_form_label`, `website_form_key` | `40-43` | none | **Out of scope**: schema and storage. |

### `ir.model` (`models/website_form.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_form_writable_fields` | `45-65` | `getFormWritableFields` | **Ported**: the fixed mail.mail set, the blacklist filter and the property pseudo-field inclusion. The `ir.model.fields` search becomes caller-supplied names. |
| `get_authorized_fields` | `68-156` | `getAuthorizedFields` | **Ported** for the transformation: inherited removal, default unrequire, translation attachment, magic/readonly/type filtering, string-domain removal and properties expansion. ORM reads (`default_get`, translated `fields_get`, `properties.base.definition`, the definition record) are caller callbacks. `literal_eval` + `Domain()` normalization is a callback too: without it a string property domain is skipped (**Gap**). |
| `get_compatible_form_models` | `159-166` | `getCompatibleFormModels` | **Ported** for the group gate and the five read keys. The `search_read` is out of scope. |

### `ir.model.fields` (`models/website_form.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `init` | `172-183` | `WEBSITE_FORM_BLACKLISTED_DEFAULT` | **Ported** as the whitelist default (`true`). The SQL updates are out of scope. |
| `_check_if_used_in_website_form` | `186-232` | `findWebsiteFormFieldUsage`, `formatFieldInUseError` | **Ported** for the `//form[@data-model_name=...]//*[@name=...]` scan and the ValidationError text, verified with the arch of `test_cannot_delete_field_used_in_website_form`. The searches over HTML columns, access rights and the unlink hook are out of scope. The scanner is hand-written (see Intentional differences). |
| `formbuilder_whitelist` | `235-261` | `planFormbuilderWhitelist`, `checkFieldsExist` | **Ported** for the empty-list and group refusals and the unknown-field ValueError text. The group check and SQL update are the caller's. |
| `website_form_blacklisted` | `263-266` | `WEBSITE_FORM_BLACKLISTED_DEFAULT` | **Out of scope** for the column itself; its default is the constant above. |

### `WebsiteForm` controller (`controllers/form.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_form_empty`, `website_form` routes | `24-52` | none | **Out of scope**: HTTP routing, CSRF, captcha, commit and rollback. |
| `_handle_website_form` | `54-94` | `isWebsiteFormSignatureValid`, `formErrorResponse`, `formErrorFieldsResponse`, `formSuccessResponse`, `FORM_INTEGRITY_ERROR_RESPONSE` | **Ported** for the signature decision and the returned JSON values. The model search, extraction, insertion, session update and transaction are out of scope. |
| `_meta_label` | `96` | `METADATA_LABEL` | **Ported**. |
| `identity` ... `tags`, `_input_filters` | `100-149` | `lib/form-input-filters.ts` | **Ported**: all fifteen type filters, including Python `int()`/`float()` parsing, `bool()`, x2many commands, tag unescaping, base64 and `plaintext2html` (with `html_keep_url`). |
| `extract_data` | `151-248` | `extractFormData` | **Ported** for the pure body: field-name decoding, file routing, property collection, custom text, metadata, input filter, required check and the error-field quirk. The sudo recordset, `_get_form_writable_fields`, the model hook and the ValidationError raise are the caller's. |
| `insert_record` | `250-284` | `buildMailMailEmailFrom`, `planMailMailValues`, `buildCustomContent`, `planCustomContentWrite`, `nl2br`, `nl2brEnclose` | **Ported** for the mail.mail sender values, custom content assembly and the field/message-log decision. The ORM create/update and `_message_log` are out of scope. Translated templates and labels are a **Gap**: the English source strings are ported. |
| `insert_attachment` | `286-323` | `planAttachments` | **Ported** for the attachment values, the many2one vs `(4, id)` link, orphan handling, the message-log plan and mail.mail attachment commands. Attachment creation and record writes are out of scope. |

### Client helpers (`static/src/builder/plugins/form/utils.js`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `getCustomField` | `21-41` | `getCustomField` | **Ported**: three default options. |
| `getQuotesEncodedName` | `72-90` | `getQuotesEncodedName` | **Ported**. |
| `isFieldRequired` | `146-157` | `isFieldRequired` | **Ported**. |
| `getModelName` | `512-514` | `getModelName` | **Ported**: the mail.mail fallback. |
| `getFormCacheKey` | `516-531` | `getFormCacheKey` | **Ported**: sorted hidden inputs, joined key and property origins. |
| `getDefaultFieldType` | `617-626` | `getDefaultFieldType` | **Ported**: more than five options turns a single choice into a dropdown. |
| `renderField`, `getFieldFormat`, `setActiveProperties`, other DOM helpers | `93-510`, `571-615` | none | **Out of scope**: DOM rendering and the editor UI. |

### Client submission (`static/src/snippets/s_website_form/form.js`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `isFileInputValid` | `818-892` | `validateFileInput` | **Ported** for the file count, size and mime-type checks and their English messages. The inline error rendering and the `_t` translation are the caller's. |
| `compareTo`, `buildVisibilityFunction`, `requirementFunction`, `getDateRequirementLimits` | `289-320`, `910-1111` | none | **Gap**: needs the DOM, the localized date formats and luxon date arithmetic. |
| `send`, `prefillValues`, `prepareDateFields`, `checkErrorFields` and the rest | `79-288`, `322-908`, `1113-1290` | none | **Out of scope**: DOM, browser validation and the HTTP POST. |

### Odoo tests (`tests/test_website_form_editor.py`)

| Odoo 20 test | Status |
| --- | --- |
| `test_tour` and the other tour tests | **Out of scope**: browser tours. |
| `test_website_form_html_escaping` | **Covered** by the `nl2br`/`htmlEscape` tests (HTML is escaped before the trusted line breaks). |
| `test_website_form_commit_when_creating` | **Out of scope**: transaction and HTTP response. |
| `test_cannot_delete_field_used_in_website_form` | **Covered** by the `findWebsiteFormFieldUsage` test using the same view arch. |
| `test_can_delete_field_when_no_access_other_field` | **Out of scope**: access rules. |
| `test_reference_field_not_offered_in_form_builder` | **Covered** by `getAuthorizedFields` dropping `reference` fields. |

## Verified versus unknown

**Verified** by `packages/addon-website-form/tests/` (96 tests across 10 files):
every input filter and its rejection cases, the signature payload and an
independent HMAC vector, extraction of known/custom/file/property values,
metadata, required and error-field quirks, mail.mail and custom-content plans,
attachment plans, the blacklist/whitelist and deletion-scan decisions, the
builder cache/model/type helpers and the file-upload validation. Expected
values are transcribed from the Odoo source and the named Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: lxml's exact parsing of malformed HTML (the port scans tags by
hand); translated strings and plural forms; Python number formatting beyond the
strings a form submits; `Domain()` evaluation, which is a caller callback;
ORM reads behind the property expansion; request/session behavior; and the
browser-side validation that depends on luxon and the DOM.

## Intentional differences

- Odoo mutates `fields_get` and the authorized field dicts while extracting;
  the port copies them, so callers never see their inputs change.
- Plans (`planMailMailValues`, `planCustomContentWrite`, `planAttachments`,
  `planFormbuilderWhitelist`) return values instead of writing records or SQL.
- `binaryFilter` returns a base64 string (Odoo's `base64.b64encode`); binary
  file submissions keep the raw bytes, as Odoo's binary branch does.
- Messages and labels are the English source strings; `_t` translation is the
  caller's.
- `many2manyFilter` returns commands as arrays (`[6, 0, [ids]]`) where Python
  returns tuples.
- `getAuthorizedFields` takes the model name and callbacks instead of an
  `env`; a nameless property definition is skipped where Odoo would key it
  under `None`.
- `findWebsiteFormFieldUsage` uses a hand-written tag scanner rather than
  lxml. It strips comments, respects quoted attribute values and decodes the
  common entities; exotic malformed markup may differ.

## Evidence

Reference: `odoo-old/addons/website/models/website_form.py`,
`controllers/form.py`, `static/src/builder/plugins/form/utils.js`,
`static/src/snippets/s_website_form/form.js` and
`tests/test_website_form_editor.py` at `67611077d3ee`.
Port: `packages/addon-website-form/` (`index.ts`, `lib/`, `tests/`).
