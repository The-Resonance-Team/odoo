# Website project

## Scope

Odoo 20 `website_project` (Online Task Submission) adds a task submission form
to the website and portal templates for the submitted task. This slice adds the
pure behavior in `packages/addon-website-project`: one root entry point,
`packages/addon-website-project/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-project` sits in tier 5, above `addon-project` (tier 4), the
same relation as the `website_project` manifest dependencies (`website`,
`project`). The `website` layer is tier 4 on its own branch; it is not in this
worktree, and no workspace dependency is declared because the port takes plain
values.

Out of scope: the HTTP controller and routes, ORM create/write, the mail
message log, the visitor and partner lookups, views, data, static assets,
security and i18n.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_project/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-website-project` and
unit-tested; it does not mean the ORM wiring or the HTTP form is ported.

## Method mapping

### `project.task` (`models/project_task.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `partner_name` | `7-8` | `computeTaskPartnerFields` | **Ported** for the related value: `partner_id.name`, stored and writable on the source. The writable inverse (a write on `partner_name` writes the partner) is ORM behavior, out of scope. Evidence: `tests/task-partner-fields.test.ts`, 4 tests. |
| `partner_company_name` | `9` | `computeTaskPartnerFields` | **Ported** for the related value: `partner_id.parent_name`, the commercial entity name. An unset partner gives False for both fields. Evidence: same file. |

### `WebsiteForm.insert_record` (`controllers/main.py:12-46`)

| Odoo 20 statement | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| project.task value defaults | `14-21` | `applyTaskInsertDefaults` | **Ported**: a visitor partner overwrites `partner_id`, then `user_ids` and `partner_id` default to False. `_get_visitor_from_request` is the caller's; other models are untouched. Evidence: `tests/task-form-insert.test.ts`, 5 tests. |
| email_from label | `27` | `buildTaskCustomContent` | **Ported**: every `email_from` occurrence in the custom text becomes `Email` (English source string; translations are a **Gap**). |
| custom label and default field content | `28-33` | `buildTaskCustomContent` | **Ported**: the `<h4>Other Information</h4>` title, the `<p>` around the default field text and the capitalized `<h4>` title for a default field other than `description`. `html2plaintext` is a **Gap**: the caller supplies the plain text. |
| custom_content assembly | `34-36` | `buildTaskCustomContent` | **Ported**: the default field content only when the data is non-empty, the custom block only when non-empty, and the metadata appended after `Metadata` with no separator (the source has none). Markup escaping is ported: labels are trusted, custom and metadata are escaped once. |
| write and message log | `38-45` | `planTaskCustomContentWrite` | **Ported** for the plan: no default field means no write and no log; an HTML default field gets `nl2br` first; the field value and the comment log share the same content. The ORM assignment and `_message_log` are out of scope. |

### `WebsiteForm.extract_data` (`controllers/main.py:48-72`)

| Odoo 20 statement | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| super extraction | `49` | `extractTaskFormData` | **Ported** as a boundary: the caller passes the `record`/`custom` result of the website form extraction (`addon-website-form` on its branch). |
| email_from guard | `50-52` | `extractTaskFormData` | **Ported**: only project.task with a truthy `email_from` runs the override, and `email_from` is copied to the record. |
| partner lookup | `51` | none | **Out of scope**: `mail.thread._partner_find_from_emails_single(..., no_create=True)` is mail behavior; the found partner id is an input. |
| found partner | `53-63` | `extractTaskFormData` | **Ported**: the partner becomes `partner_id`; `partner_name` and `partner_company_name` (and `partner_phone` unless the partner is the connected user) move from the record into the custom text as `field : value` lines, appended after a newline. The public-user check is an input boolean. Evidence: `tests/task-form-extract.test.ts`, 9 tests, including the `test_portal_task_submission` scenario. |
| no partner | `64-71` | `extractTaskFormData` | **Ported**: `partner_id` is cleared and only the submitted phone, name and company values are kept on the record. |

### Other addon content

| Odoo 20 item | Source | Status |
| --- | --- | --- |
| Form routes (`/website/form/project.task`) | inherited from `website/controllers/form.py` | **Out of scope**: HTTP, CSRF, captcha and transaction handling. |
| Form configuration | `data/website_project_data.xml` | **Out of scope**: schema and data (the task form whitelist and the description default field). |
| Portal templates | `views/project_portal_project_task_template.xml`, `views/project_portal_project_project_template.xml` | **Out of scope**: QWeb views. The task URL `/my/tasks/#{task.id}` and the submitted page `/your-task-has-been-submitted` are view values, not ported. |
| Website editor patch | `static/src/js/website_project_editor.js` | **Out of scope**: frontend JS. |
| Translations | `i18n/` | **Out of scope**: the English source strings are ported. |

## Verified versus unknown

**Verified** by `packages/addon-website-project/tests/` (42 tests across 4
files): the related partner values, markup escaping and concatenation,
`nl2br`/`nl2br_enclose`, the project.task defaults, the custom content
assembly and the write plan, and the extraction branches. The description
composition of `test_portal_task_submission`
(`tests/test_project_portal_access.py:71-72`) is asserted exactly. Expected
values are transcribed from the Odoo source; no differential run against a
live Odoo is included.

**Unknown**:

- `html2plaintext` (odoo/tools/mail.py:617): the lxml-based conversion is not
  ported, so the caller's plain text is trusted to match it.
- Translations and plural forms: only the English source strings are used.
- The stored HTML sanitization: the Odoo test asserts `task.description` after
  the ORM write; this port asserts the pre-write plan content.
- The partner lookup selection and the visitor partner resolution (mail and
  `ir.http` behavior).
- `_message_log` and the mail side of the submission.

## Intentional differences

- Odoo mutates the `values` and `data` dictionaries in place; the port returns
  copies so callers never see their inputs change.
- `planTaskCustomContentWrite` returns the field write and message-log plan
  instead of assigning the field and posting the message.
- Ids are `bigint`, Odoo's `False` is `false`, and a record is a plain readonly
  value.

## Evidence

- `odoo-old/addons/website_project/models/project_task.py`
- `odoo-old/addons/website_project/controllers/main.py`
- `odoo-old/addons/website_project/tests/test_project_portal_access.py`
- `odoo-old/addons/website/controllers/form.py` (the super extraction and
  insertion)
- `odoo-old/odoo/addons/base/models/ir_qweb_fields.py` (`nl2br`,
  `nl2br_enclose`)
- The tests under `packages/addon-website-project/tests/`
